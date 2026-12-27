import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  createListingBatcher,
  LISTING_CACHE_TTL_MS,
  LISTING_DEBOUNCE_MS,
} from './batcher';

afterEach(() => {
  vi.useRealTimers();
});

describe('listing batcher', () => {
  it('merges ids found during the debounce window into one lookup', async () => {
    vi.useFakeTimers();
    const lookup = vi.fn(() =>
      Promise.resolve({
        ok: true as const,
        value: [{ illustId: '111', languages: ['en' as const] }],
      }),
    );
    const onChange = vi.fn();
    const batcher = createListingBatcher({ lookup, onChange });

    batcher.request(['111']);
    batcher.request(['333']);
    expect(lookup).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(LISTING_DEBOUNCE_MS);
    expect(lookup).toHaveBeenCalledTimes(1);
    expect(lookup).toHaveBeenCalledWith(['111', '333']);
    expect(batcher.languagesFor('111')).toEqual(['en']);
    expect(batcher.languagesFor('333')).toEqual([]);
    batcher.stop();
  });

  it('splits more than 60 ids into chunks', async () => {
    vi.useFakeTimers();
    const lookup = vi.fn((ids: string[]) =>
      Promise.resolve({
        ok: true as const,
        value: ids.map((illustId) => ({
          illustId,
          languages: ['en' as const],
        })),
      }),
    );
    const batcher = createListingBatcher({
      lookup,
      onChange: () => undefined,
    });
    const ids = Array.from({ length: 61 }, (_, index) => String(index + 1));
    batcher.request(ids);
    await vi.advanceTimersByTimeAsync(LISTING_DEBOUNCE_MS);
    expect(lookup).toHaveBeenCalledTimes(2);
    expect(lookup.mock.calls[0]?.[0]).toHaveLength(60);
    expect(lookup.mock.calls[1]?.[0]).toEqual(['61']);
    batcher.stop();
  });

  it('expires cached languages after the TTL', async () => {
    vi.useFakeTimers();
    let now = 0;
    const lookup = vi.fn(() =>
      Promise.resolve({
        ok: true as const,
        value: [{ illustId: '111', languages: ['en' as const] }],
      }),
    );
    const batcher = createListingBatcher({
      lookup,
      onChange: () => undefined,
      now: () => now,
    });
    batcher.request(['111']);
    await vi.advanceTimersByTimeAsync(LISTING_DEBOUNCE_MS);
    expect(batcher.languagesFor('111')).toEqual(['en']);

    now = LISTING_CACHE_TTL_MS + 1;
    expect(batcher.languagesFor('111')).toBeUndefined();
    batcher.request(['111']);
    await vi.advanceTimersByTimeAsync(LISTING_DEBOUNCE_MS);
    expect(lookup).toHaveBeenCalledTimes(2);
    batcher.stop();
  });

  it('does not cache a failed lookup and skips ids already in flight', async () => {
    vi.useFakeTimers();
    let resolveLookup:
      ((value: { ok: false; error: 'unavailable' }) => void) | undefined;
    const lookup = vi.fn(
      () =>
        new Promise<{ ok: false; error: 'unavailable' }>((resolve) => {
          resolveLookup = resolve;
        }),
    );
    const batcher = createListingBatcher({
      lookup,
      onChange: () => undefined,
    });

    batcher.request(['111']);
    await vi.advanceTimersByTimeAsync(LISTING_DEBOUNCE_MS);
    expect(lookup).toHaveBeenCalledTimes(1);

    batcher.request(['111']);
    await vi.advanceTimersByTimeAsync(LISTING_DEBOUNCE_MS);
    expect(lookup).toHaveBeenCalledTimes(1);

    resolveLookup?.({ ok: false, error: 'unavailable' });
    await Promise.resolve();
    expect(batcher.languagesFor('111')).toBeUndefined();

    lookup.mockImplementation(() =>
      Promise.resolve({ ok: false, error: 'unavailable' }),
    );
    batcher.request(['111']);
    await vi.advanceTimersByTimeAsync(LISTING_DEBOUNCE_MS);
    expect(lookup).toHaveBeenCalledTimes(2);
    batcher.stop();
  });
});
