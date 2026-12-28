import { describe, expect, it } from 'vitest';
import {
  PROFILE_LINK_MAX,
  isNormalizedProfileLink,
  normalizeProfileLink,
  normalizeProfileLinks,
  profileLinkLabel,
} from './profile-links';

function expectLink(
  input: string,
  url: string,
  platform: string | null,
  label: string,
): void {
  expect(normalizeProfileLink(input)).toEqual({ url, platform, label });
}

function expectInvalid(input: string): void {
  expect(normalizeProfileLink(input)).toEqual({ error: 'invalid_link' });
}

describe('normalizeProfileLink', () => {
  it('rebuilds every known platform from its profile URL', () => {
    expectLink(
      'https://www.pixiv.net/users/123',
      'https://www.pixiv.net/users/123',
      'pixiv',
      'Pixiv',
    );
    expectLink(
      'https://www.pixiv.net/en/users/123?ref=share',
      'https://www.pixiv.net/users/123',
      'pixiv',
      'Pixiv',
    );
    expectLink(
      'https://twitter.com/Example_1?s=20',
      'https://x.com/Example_1',
      'x',
      'X',
    );
    expectLink(
      'https://bsky.app/profile/alice.bsky.social',
      'https://bsky.app/profile/alice.bsky.social',
      'bluesky',
      'Bluesky',
    );
    expectLink(
      'https://misskey.io/@alice',
      'https://misskey.io/@alice',
      'misskey',
      'Misskey.io',
    );
    expectLink(
      'https://youtube.com/@Studio',
      'https://www.youtube.com/@Studio',
      'youtube',
      'YouTube',
    );
    expectLink(
      'https://instagram.com/artist.name',
      'https://www.instagram.com/artist.name',
      'instagram',
      'Instagram',
    );
    expectLink(
      'https://twitch.tv/streamer',
      'https://www.twitch.tv/streamer',
      'twitch',
      'Twitch',
    );
    expectLink(
      'https://www.github.com/octocat',
      'https://github.com/octocat',
      'github',
      'GitHub',
    );
    expectLink(
      'https://www.fanbox.cc/@creator',
      'https://creator.fanbox.cc',
      'fanbox',
      'pixivFANBOX',
    );
    expectLink(
      'https://creator.fanbox.cc/',
      'https://creator.fanbox.cc',
      'fanbox',
      'pixivFANBOX',
    );
    expectLink(
      'https://shop.booth.pm/',
      'https://shop.booth.pm',
      'booth',
      'BOOTH',
    );
    expectLink(
      'https://skeb.jp/@artist',
      'https://skeb.jp/@artist',
      'skeb',
      'Skeb',
    );
    expectLink(
      'https://ko-fi.com/artist',
      'https://ko-fi.com/artist',
      'kofi',
      'Ko-fi',
    );
    expectLink(
      'https://www.patreon.com/c/artist',
      'https://www.patreon.com/artist',
      'patreon',
      'Patreon',
    );
    expectLink(
      'https://fantia.jp/fanclubs/495517',
      'https://fantia.jp/fanclubs/495517',
      'fantia',
      'Fantia',
    );
    expectLink(
      'https://www.melonbooks.co.jp/circle/index.php?circle_id=113703&utm_source=x',
      'https://www.melonbooks.co.jp/circle/index.php?circle_id=113703',
      'melonbooks',
      'Melonbooks',
    );
    expectLink(
      'https://www.dmm.co.jp/dc/doujin/-/list/=/article=maker/id=208952/sort=date/',
      'https://www.dmm.co.jp/dc/doujin/-/list/=/article=maker/id=208952/',
      'fanza',
      'FANZA',
    );
    expectLink(
      'https://www.dmm.co.jp/mono/doujin/-/list/=/article=maker/id=300289/',
      'https://www.dmm.co.jp/dc/doujin/-/list/=/article=maker/id=300289/',
      'fanza',
      'FANZA',
    );
  });

  it('adds https to a bare host and drops a custom-site fragment', () => {
    expectLink(
      'example.com/about#team',
      'https://example.com/about',
      null,
      'example.com',
    );
  });

  it('rejects non-profile paths on known hosts', () => {
    expectInvalid('https://x.com/home');
    expectInvalid('https://x.com/search?q=pixiv');
    expectInvalid('https://www.pixiv.net/artworks/111');
    expectInvalid('https://fantia.jp/posts/1');
    expectInvalid(
      'https://www.melonbooks.co.jp/detail/detail.php?product_id=1',
    );
    expectInvalid('https://www.dmm.co.jp/dc/doujin/-/detail/=/cid=d_1/');
  });

  it('rejects custom sites that fail the website checks', () => {
    expectInvalid('http://example.com');
    expectInvalid('https://user:pass@example.com');
    expectInvalid('https://example.com:8443');
    expectInvalid('https://127.0.0.1/');
    expectInvalid('https://[::1]/');
    expectInvalid('https://localhost/');
    expectInvalid('https://intranet/');
    expectInvalid('https://xn--exmple-cua.com');
    expectInvalid('https://bit.ly/abcd');
    expectInvalid('https://t.co/abcd');
    expectInvalid('https://pixiv-login.example');
    expectInvalid('https://fanza-free.example');
    expectInvalid('https://x-verify.example');
    expectInvalid('https://grabify.link/track');
  });

  it('rejects empty and non-string input', () => {
    expect(normalizeProfileLink('')).toEqual({ error: 'invalid_link' });
    expect(normalizeProfileLink(null)).toEqual({ error: 'invalid_link' });
  });
});

describe('normalizeProfileLinks', () => {
  it('keeps two links on the same platform', () => {
    const result = normalizeProfileLinks([
      'https://x.com/one',
      'https://twitter.com/two',
    ]);
    expect(result).toEqual({
      ok: true,
      links: [
        { url: 'https://x.com/one', platform: 'x', label: 'X' },
        { url: 'https://x.com/two', platform: 'x', label: 'X' },
      ],
    });
  });

  it('rejects a duplicate after normalization', () => {
    expect(
      normalizeProfileLinks([
        'https://twitter.com/same?s=20',
        'https://x.com/same',
      ]),
    ).toEqual({ ok: false, error: 'duplicate_link', index: 1 });
  });

  it('rejects more than 20 links', () => {
    const inputs = Array.from(
      { length: PROFILE_LINK_MAX + 1 },
      (_, index) => `https://example.com/${index}`,
    );
    expect(normalizeProfileLinks(inputs)).toEqual({
      ok: false,
      error: 'too_many_links',
    });
  });

  it('returns the index of the first bad link', () => {
    expect(
      normalizeProfileLinks(['https://example.com', 'https://bit.ly/x']),
    ).toEqual({ ok: false, error: 'invalid_link', index: 1 });
  });
});

describe('profileLinkLabel', () => {
  it('uses the platform name or the custom hostname', () => {
    expect(profileLinkLabel({ url: 'https://x.com/one', platform: 'x' })).toBe(
      'X',
    );
    expect(
      profileLinkLabel({ url: 'https://example.com/about', platform: null }),
    ).toBe('example.com');
  });

  it('narrows a successful normalize result', () => {
    const result = normalizeProfileLink('https://github.com/octocat');
    expect(isNormalizedProfileLink(result)).toBe(true);
  });
});
