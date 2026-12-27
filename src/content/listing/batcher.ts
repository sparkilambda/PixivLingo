import { LISTING_BATCH_MAX } from '../../lib/listing';
import type { LanguageCode } from '../../lib/languages';
import type { TranslatedIllustsResponse } from '../../lib/provider/types';

export const LISTING_DEBOUNCE_MS = 150;
export const LISTING_CACHE_TTL_MS = 5 * 60 * 1000;

export type ListingLookup = (
  illustIds: string[],
) => Promise<TranslatedIllustsResponse>;

type CacheEntry = {
  languages: LanguageCode[];
  expiresAt: number;
};

export type ListingBatcher = {
  request: (ids: readonly string[]) => void;
  languagesFor: (illustId: string) => LanguageCode[] | undefined;
  stop: () => void;
};

export function createListingBatcher(options: {
  lookup: ListingLookup;
  onChange: () => void;
  debounceMs?: number;
  ttlMs?: number;
  now?: () => number;
}): ListingBatcher {
  const debounceMs = options.debounceMs ?? LISTING_DEBOUNCE_MS;
  const ttlMs = options.ttlMs ?? LISTING_CACHE_TTL_MS;
  const now = options.now ?? Date.now;
  const cache = new Map<string, CacheEntry>();
  const inflight = new Set<string>();
  const pending = new Set<string>();
  let timer: ReturnType<typeof setTimeout> | null = null;
  let stopped = false;
  let flushing = false;

  const isFresh = (illustId: string): boolean => {
    const entry = cache.get(illustId);
    return entry !== undefined && entry.expiresAt > now();
  };

  const schedule = () => {
    if (stopped || timer !== null || flushing) {
      return;
    }
    timer = setTimeout(() => {
      timer = null;
      void flush();
    }, debounceMs);
  };

  const flush = async () => {
    if (stopped || flushing) {
      return;
    }
    flushing = true;
    try {
      while (!stopped && pending.size > 0) {
        const ids = [...pending].filter(
          (id) => !inflight.has(id) && !isFresh(id),
        );
        pending.clear();
        for (let index = 0; index < ids.length; index += LISTING_BATCH_MAX) {
          const chunk = ids.slice(index, index + LISTING_BATCH_MAX);
          for (const id of chunk) {
            inflight.add(id);
          }
          try {
            const result = await options.lookup(chunk);
            if (stopped) {
              return;
            }
            if (result.ok) {
              const found = new Map(
                result.value.map((entry) => [entry.illustId, entry.languages]),
              );
              const expiresAt = now() + ttlMs;
              for (const id of chunk) {
                cache.set(id, {
                  languages: found.get(id) ?? [],
                  expiresAt,
                });
              }
            }
          } finally {
            for (const id of chunk) {
              inflight.delete(id);
            }
          }
          options.onChange();
        }
      }
    } finally {
      flushing = false;
      if (!stopped && pending.size > 0) {
        schedule();
      }
    }
  };

  return {
    request(ids) {
      if (stopped) {
        return;
      }
      let queued = false;
      for (const id of ids) {
        if (!/^[0-9]+$/.test(id) || isFresh(id) || inflight.has(id)) {
          continue;
        }
        pending.add(id);
        queued = true;
      }
      if (queued) {
        schedule();
      }
    },
    languagesFor(illustId) {
      const entry = cache.get(illustId);
      if (!entry || entry.expiresAt <= now()) {
        return undefined;
      }
      return entry.languages;
    },
    stop() {
      stopped = true;
      pending.clear();
      if (timer !== null) {
        clearTimeout(timer);
        timer = null;
      }
    },
  };
}
