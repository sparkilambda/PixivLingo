import { afterEach, describe, expect, it } from 'vitest';
import {
  mountListingTag,
  removeListingTag,
  TAG_HOST_NAME,
  tagLanguages,
  translatedLabel,
} from './tags';

afterEach(() => {
  document.body.replaceChildren();
});

describe('tagLanguages', () => {
  it('keeps matching languages in the user priority order', () => {
    expect(tagLanguages(['pt', 'en', 'es'], ['es', 'en'])).toEqual([
      'es',
      'en',
    ]);
  });

  it('returns nothing when none of the preferred languages match', () => {
    expect(tagLanguages(['fr'], ['en', 'es'])).toEqual([]);
  });

  it('drops duplicate preferred codes', () => {
    expect(tagLanguages(['en'], ['en', 'en'])).toEqual(['en']);
  });
});

describe('listing tags', () => {
  it('renders one pill per language and a group label', () => {
    document.body.innerHTML = `
      <a href="https://www.pixiv.net/en/artworks/111">
        <img src="https://i.pximg.net/c/250x250_80_a2/img-master/img/111_p0_square1200.jpg" />
      </a>
    `;
    const anchor = document.querySelector('a');
    const img = document.querySelector('img');
    if (
      !(anchor instanceof HTMLAnchorElement) ||
      !(img instanceof HTMLImageElement)
    ) {
      throw new Error('fixture markup is missing');
    }

    const host = mountListingTag(anchor, img, '111', ['en', 'es']);
    const pills = host.shadowRoot?.querySelectorAll('.pixiv-lingo-listing-tag');
    const group = host.shadowRoot?.querySelector('.pixiv-lingo-listing-tags');

    expect(host.tagName.toLowerCase()).toBe(TAG_HOST_NAME);
    expect([...(pills ?? [])].map((pill) => pill.textContent)).toEqual([
      'EN',
      'ES',
    ]);
    expect(group?.getAttribute('aria-label')).toBe(
      translatedLabel(['en', 'es']),
    );
    expect(pills?.[0]?.getAttribute('aria-hidden')).toBe('true');
  });

  it('replaces pills when the language list changes and removes the host', () => {
    document.body.innerHTML = `
      <a href="https://www.pixiv.net/en/artworks/111">
        <span>
          <img src="https://i.pximg.net/c/250x250_80_a2/img-master/img/111_p0_square1200.jpg" />
        </span>
      </a>
    `;
    const anchor = document.querySelector('a');
    const img = document.querySelector('img');
    if (
      !(anchor instanceof HTMLAnchorElement) ||
      !(img instanceof HTMLImageElement)
    ) {
      throw new Error('fixture markup is missing');
    }

    const host = mountListingTag(anchor, img, '111', ['en', 'pt']);
    mountListingTag(anchor, img, '111', ['pt']);
    expect(
      [
        ...(host.shadowRoot?.querySelectorAll('.pixiv-lingo-listing-tag') ??
          []),
      ].map((pill) => pill.textContent),
    ).toEqual(['PT']);

    removeListingTag(host);
    expect(document.querySelector(TAG_HOST_NAME)).toBeNull();
  });
});
