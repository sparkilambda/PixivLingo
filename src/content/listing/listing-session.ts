import type { ContentScriptContext } from 'wxt/utils/content-script-context';
import type { LanguageCode } from '../../lib/languages';
import { requestTranslatedIllusts } from '../../lib/messages/client';
import {
  findArtworkThumbnails,
  parseArtworkUrl,
  type ArtworkThumbnail,
} from '../pixiv';
import {
  createListingBatcher,
  type ListingBatcher,
  type ListingLookup,
} from './batcher';
import {
  mountListingTag,
  removeAllListingTags,
  removeListingTag,
  TAG_HOST_NAME,
  tagLanguages,
} from './tags';

export type ListingSession = {
  update: (languages: readonly LanguageCode[]) => void;
  stop: () => void;
};

export function startListingSession(
  ctx: ContentScriptContext,
  languages: readonly LanguageCode[],
  lookup: ListingLookup = requestTranslatedIllusts,
): ListingSession {
  let currentLanguages = [...languages];
  let stopped = false;
  let frame = 0;
  const hosts = new Map<HTMLAnchorElement, HTMLElement>();

  const render = (thumbnails: ArtworkThumbnail[]) => {
    const live = new Set(thumbnails.map((thumb) => thumb.anchor));
    for (const [anchor, host] of hosts) {
      if (!live.has(anchor) || !host.isConnected) {
        removeListingTag(host);
        hosts.delete(anchor);
      }
    }

    for (const thumb of thumbnails) {
      const available = batcher.languagesFor(thumb.illustId);
      const codes =
        available === undefined
          ? []
          : tagLanguages(available, currentLanguages);
      const existing = hosts.get(thumb.anchor);
      if (codes.length === 0) {
        if (existing) {
          removeListingTag(existing);
          hosts.delete(thumb.anchor);
        }
        continue;
      }
      const host = mountListingTag(
        thumb.anchor,
        thumb.img,
        thumb.illustId,
        codes,
      );
      hosts.set(thumb.anchor, host);
    }
  };

  const scan = () => {
    if (stopped) {
      return;
    }
    const thumbnails = findArtworkThumbnails(
      document,
      parseArtworkUrl(location.href),
    );
    batcher.request(thumbnails.map((thumb) => thumb.illustId));
    render(thumbnails);
  };

  const batcher: ListingBatcher = createListingBatcher({
    lookup,
    onChange: scan,
  });

  const schedule = () => {
    if (stopped || frame) {
      return;
    }
    frame = ctx.requestAnimationFrame(() => {
      frame = 0;
      scan();
    });
  };

  const observer = new MutationObserver((records) => {
    const ours = records.every((record) => {
      const node = record.target;
      if (node instanceof Element && node.closest(TAG_HOST_NAME)) {
        return true;
      }
      return [...record.addedNodes, ...record.removedNodes].every(
        (entry) =>
          entry instanceof Element &&
          (entry.tagName.toLowerCase() === TAG_HOST_NAME ||
            entry.closest(TAG_HOST_NAME) !== null),
      );
    });
    if (!ours) {
      schedule();
    }
  });
  observer.observe(document.body, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['src', 'srcset', 'href'],
  });

  ctx.addEventListener(window, 'wxt:locationchange', schedule);
  scan();

  return {
    update(next) {
      currentLanguages = [...next];
      scan();
    },
    stop() {
      if (stopped) {
        return;
      }
      stopped = true;
      observer.disconnect();
      batcher.stop();
      if (frame) {
        cancelAnimationFrame(frame);
        frame = 0;
      }
      for (const host of hosts.values()) {
        removeListingTag(host);
      }
      hosts.clear();
      removeAllListingTags();
      for (const leftover of document.querySelectorAll(TAG_HOST_NAME)) {
        leftover.remove();
      }
    },
  };
}
