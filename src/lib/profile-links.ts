export const PROFILE_LINK_MAX = 20;
export const PROFILE_LINK_URL_MAX = 300;

export const PROFILE_PLATFORMS = [
  'pixiv',
  'x',
  'bluesky',
  'misskey',
  'youtube',
  'instagram',
  'twitch',
  'github',
  'fanbox',
  'booth',
  'skeb',
  'kofi',
  'patreon',
  'fantia',
  'melonbooks',
  'fanza',
] as const;

export type ProfilePlatform = (typeof PROFILE_PLATFORMS)[number];

export type NormalizedProfileLink = {
  url: string;
  platform: ProfilePlatform | null;
  label: string;
};

export type ProfileLinkError = 'invalid_link';

export type NormalizeProfileLinkResult =
  NormalizedProfileLink | { error: ProfileLinkError };

export type NormalizeProfileLinksResult =
  | { ok: true; links: NormalizedProfileLink[] }
  | {
      ok: false;
      error: ProfileLinkError | 'duplicate_link' | 'too_many_links';
      index?: number;
    };

type KnownMatch = NormalizedProfileLink | 'invalid' | null;

const PLATFORM_LABELS: Record<ProfilePlatform, string> = {
  pixiv: 'Pixiv',
  x: 'X',
  bluesky: 'Bluesky',
  misskey: 'Misskey.io',
  youtube: 'YouTube',
  instagram: 'Instagram',
  twitch: 'Twitch',
  github: 'GitHub',
  fanbox: 'pixivFANBOX',
  booth: 'BOOTH',
  skeb: 'Skeb',
  kofi: 'Ko-fi',
  patreon: 'Patreon',
  fantia: 'Fantia',
  melonbooks: 'Melonbooks',
  fanza: 'FANZA',
};

const SHORTENER_HOSTS = new Set([
  'bit.ly',
  't.co',
  'tinyurl.com',
  'is.gd',
  'goo.gl',
  'ow.ly',
  'buff.ly',
  'cutt.ly',
  'rebrand.ly',
  'tiny.cc',
  'rb.gy',
  'shorturl.at',
  'lnkd.in',
  'trib.al',
  'v.gd',
  's.id',
]);

const BLOCKED_HOSTS = new Set([
  'grabify.link',
  'iplogger.org',
  'iplogger.com',
  'iplogger.ru',
  '2no.co',
  'yip.su',
  'blasze.com',
  'psb.sbs',
  'bmwforum.co',
  'leancoding.co',
  'spottyfly.com',
  'stopify.co',
  'curiouscat.me',
  'al.dmm.co.jp',
  'al.fanza.com',
]);

const BRAND_TOKENS = [
  'pixiv',
  'twitter',
  'bluesky',
  'misskey',
  'youtube',
  'instagram',
  'twitch',
  'github',
  'fanbox',
  'booth',
  'skeb',
  'kofi',
  'patreon',
  'fantia',
  'melonbooks',
  'fanza',
  'dmm',
] as const;

const X_RESERVED = new Set([
  'home',
  'explore',
  'search',
  'settings',
  'i',
  'intent',
  'share',
  'login',
  'signup',
  'compose',
  'messages',
  'notifications',
  'tos',
  'privacy',
  'hashtag',
]);

const INSTAGRAM_RESERVED = new Set([
  'p',
  'reel',
  'reels',
  'stories',
  'explore',
  'accounts',
  'direct',
  'about',
  'legal',
]);

const TWITCH_RESERVED = new Set([
  'directory',
  'downloads',
  'jobs',
  'p',
  'settings',
  'subscriptions',
  'inventory',
  'wallet',
  'drops',
]);

const GITHUB_RESERVED = new Set([
  'settings',
  'orgs',
  'organizations',
  'marketplace',
  'explore',
  'topics',
  'collections',
  'events',
  'sponsors',
  'login',
  'signup',
  'notifications',
  'pulls',
  'issues',
  'codespaces',
  'features',
  'pricing',
  'about',
  'security',
  'enterprise',
  'readme',
]);

const PATREON_RESERVED = new Set([
  'home',
  'login',
  'signup',
  'explore',
  'settings',
  'messages',
  'posts',
  'create',
]);

const KOFI_RESERVED = new Set([
  'home',
  'login',
  'signup',
  'explore',
  'settings',
  'account',
  'manage',
]);

const PIXIV_HOSTS = new Set(['www.pixiv.net', 'pixiv.net']);
const X_HOSTS = new Set([
  'x.com',
  'www.x.com',
  'twitter.com',
  'www.twitter.com',
  'mobile.twitter.com',
  'mobile.x.com',
]);
const BLUESKY_HOSTS = new Set(['bsky.app', 'www.bsky.app']);
const MISSKEY_HOSTS = new Set(['misskey.io', 'www.misskey.io']);
const YOUTUBE_HOSTS = new Set([
  'www.youtube.com',
  'youtube.com',
  'm.youtube.com',
]);
const INSTAGRAM_HOSTS = new Set(['www.instagram.com', 'instagram.com']);
const TWITCH_HOSTS = new Set(['www.twitch.tv', 'twitch.tv']);
const GITHUB_HOSTS = new Set(['github.com', 'www.github.com']);
const FANBOX_HOSTS = new Set(['www.fanbox.cc', 'fanbox.cc']);
const BOOTH_HOSTS = new Set(['booth.pm', 'www.booth.pm']);
const SKEB_HOSTS = new Set(['skeb.jp', 'www.skeb.jp']);
const KOFI_HOSTS = new Set(['ko-fi.com', 'www.ko-fi.com']);
const PATREON_HOSTS = new Set(['www.patreon.com', 'patreon.com']);
const FANTIA_HOSTS = new Set(['fantia.jp', 'www.fantia.jp']);
const MELONBOOKS_HOSTS = new Set(['www.melonbooks.co.jp', 'melonbooks.co.jp']);
const FANZA_HOSTS = new Set(['www.dmm.co.jp', 'dmm.co.jp']);

const OFFICIAL_HOSTS = new Set([
  ...PIXIV_HOSTS,
  ...X_HOSTS,
  ...BLUESKY_HOSTS,
  ...MISSKEY_HOSTS,
  ...YOUTUBE_HOSTS,
  ...INSTAGRAM_HOSTS,
  ...TWITCH_HOSTS,
  ...GITHUB_HOSTS,
  ...FANBOX_HOSTS,
  ...BOOTH_HOSTS,
  ...SKEB_HOSTS,
  ...KOFI_HOSTS,
  ...PATREON_HOSTS,
  ...FANTIA_HOSTS,
  ...MELONBOOKS_HOSTS,
  ...FANZA_HOSTS,
]);

const IPV4 = /^(?:\d{1,3}\.){3}\d{1,3}$/;
const HANDLE = /^[A-Za-z0-9._-]+$/;
const PIXIV_ID = /^[0-9]+$/;
const X_HANDLE = /^[A-Za-z0-9_]{1,15}$/;
const GITHUB_HANDLE = /^[A-Za-z0-9](?:[A-Za-z0-9]|-(?=[A-Za-z0-9])){0,38}$/;
const TWITCH_HANDLE = /^[A-Za-z0-9_]{4,25}$/;
const NUMERIC_ID = /^[0-9]+$/;
const FANBOX_HANDLE = /^[A-Za-z0-9_-]+$/;
const BOOTH_HANDLE = /^[A-Za-z0-9-]+$/;
const TLD = /^[A-Za-z]{2,}$/;

function invalid(): { error: ProfileLinkError } {
  return { error: 'invalid_link' };
}

export function isNormalizedProfileLink(
  value: NormalizeProfileLinkResult,
): value is NormalizedProfileLink {
  return !('error' in value);
}

function withScheme(input: string): string {
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(input)) {
    return input;
  }
  return `https://${input}`;
}

function pathParts(pathname: string): string[] {
  return pathname
    .split('/')
    .filter((part) => part.length > 0)
    .map((part) => {
      try {
        return decodeURIComponent(part);
      } catch {
        return part;
      }
    });
}

function hostLabels(hostname: string): string[] {
  return hostname.split('.').filter((part) => part.length > 0);
}

function isOfficialHost(hostname: string): boolean {
  if (OFFICIAL_HOSTS.has(hostname)) {
    return true;
  }
  if (hostname.endsWith('.fanbox.cc') && hostname !== 'fanbox.cc') {
    return FANBOX_HANDLE.test(hostname.slice(0, -'.fanbox.cc'.length));
  }
  if (hostname.endsWith('.booth.pm') && hostname !== 'booth.pm') {
    return BOOTH_HANDLE.test(hostname.slice(0, -'.booth.pm'.length));
  }
  return false;
}

function hasBrandLookalike(hostname: string): boolean {
  if (isOfficialHost(hostname)) {
    return false;
  }
  const parts = hostname.split(/[.-]/).filter((part) => part.length > 0);
  if (parts.includes('x')) {
    return true;
  }
  return BRAND_TOKENS.some((token) => hostname.includes(token));
}

function knownLink(
  platform: ProfilePlatform,
  url: string,
): NormalizedProfileLink {
  return { url, platform, label: PLATFORM_LABELS[platform] };
}

function matchPixiv(url: URL): KnownMatch {
  if (!PIXIV_HOSTS.has(url.hostname)) {
    return null;
  }
  const parts = pathParts(url.pathname);
  const id =
    parts.length === 2 && parts[0] === 'users'
      ? parts[1]
      : parts.length === 3 && parts[0] === 'en' && parts[1] === 'users'
        ? parts[2]
        : null;
  if (!id || !PIXIV_ID.test(id)) {
    return 'invalid';
  }
  return knownLink('pixiv', `https://www.pixiv.net/users/${id}`);
}

function matchX(url: URL): KnownMatch {
  if (!X_HOSTS.has(url.hostname)) {
    return null;
  }
  const parts = pathParts(url.pathname);
  const handle = parts.length === 1 ? parts[0] : null;
  if (
    !handle ||
    !X_HANDLE.test(handle) ||
    X_RESERVED.has(handle.toLowerCase())
  ) {
    return 'invalid';
  }
  return knownLink('x', `https://x.com/${handle}`);
}

function matchBluesky(url: URL): KnownMatch {
  if (!BLUESKY_HOSTS.has(url.hostname)) {
    return null;
  }
  const parts = pathParts(url.pathname);
  const handle = parts.length === 2 && parts[0] === 'profile' ? parts[1] : null;
  if (!handle || handle.length === 0) {
    return 'invalid';
  }
  return knownLink(
    'bluesky',
    `https://bsky.app/profile/${encodeURIComponent(handle)}`,
  );
}

function matchMisskey(url: URL): KnownMatch {
  if (!MISSKEY_HOSTS.has(url.hostname)) {
    return null;
  }
  const parts = pathParts(url.pathname);
  const raw = parts.length === 1 ? parts[0] : null;
  const handle = raw?.startsWith('@') ? raw.slice(1) : null;
  if (!handle || !HANDLE.test(handle)) {
    return 'invalid';
  }
  return knownLink('misskey', `https://misskey.io/@${handle}`);
}

function matchYoutube(url: URL): KnownMatch {
  if (!YOUTUBE_HOSTS.has(url.hostname)) {
    return null;
  }
  const parts = pathParts(url.pathname);
  const raw = parts.length === 1 ? parts[0] : null;
  const handle = raw?.startsWith('@') ? raw.slice(1) : null;
  if (!handle || !HANDLE.test(handle)) {
    return 'invalid';
  }
  return knownLink('youtube', `https://www.youtube.com/@${handle}`);
}

function matchInstagram(url: URL): KnownMatch {
  if (!INSTAGRAM_HOSTS.has(url.hostname)) {
    return null;
  }
  const parts = pathParts(url.pathname);
  const handle = parts.length === 1 ? parts[0] : null;
  if (
    !handle ||
    !HANDLE.test(handle) ||
    INSTAGRAM_RESERVED.has(handle.toLowerCase())
  ) {
    return 'invalid';
  }
  return knownLink('instagram', `https://www.instagram.com/${handle}`);
}

function matchTwitch(url: URL): KnownMatch {
  if (!TWITCH_HOSTS.has(url.hostname)) {
    return null;
  }
  const parts = pathParts(url.pathname);
  const handle = parts.length === 1 ? parts[0] : null;
  if (
    !handle ||
    !TWITCH_HANDLE.test(handle) ||
    TWITCH_RESERVED.has(handle.toLowerCase())
  ) {
    return 'invalid';
  }
  return knownLink('twitch', `https://www.twitch.tv/${handle}`);
}

function matchGithub(url: URL): KnownMatch {
  if (!GITHUB_HOSTS.has(url.hostname)) {
    return null;
  }
  const parts = pathParts(url.pathname);
  const handle = parts.length === 1 ? parts[0] : null;
  if (
    !handle ||
    !GITHUB_HANDLE.test(handle) ||
    GITHUB_RESERVED.has(handle.toLowerCase())
  ) {
    return 'invalid';
  }
  return knownLink('github', `https://github.com/${handle}`);
}

function matchFanbox(url: URL): KnownMatch {
  if (FANBOX_HOSTS.has(url.hostname)) {
    const parts = pathParts(url.pathname);
    const raw = parts.length === 1 ? parts[0] : null;
    const handle = raw?.startsWith('@') ? raw.slice(1) : null;
    if (!handle || !FANBOX_HANDLE.test(handle)) {
      return 'invalid';
    }
    return knownLink('fanbox', `https://${handle}.fanbox.cc`);
  }
  if (url.hostname.endsWith('.fanbox.cc')) {
    const handle = url.hostname.slice(0, -'.fanbox.cc'.length);
    if (!FANBOX_HANDLE.test(handle) || pathParts(url.pathname).length > 0) {
      return 'invalid';
    }
    return knownLink('fanbox', `https://${handle}.fanbox.cc`);
  }
  return null;
}

function matchBooth(url: URL): KnownMatch {
  if (url.hostname.endsWith('.booth.pm') && !BOOTH_HOSTS.has(url.hostname)) {
    const handle = url.hostname.slice(0, -'.booth.pm'.length);
    if (!BOOTH_HANDLE.test(handle) || pathParts(url.pathname).length > 0) {
      return 'invalid';
    }
    return knownLink('booth', `https://${handle}.booth.pm`);
  }
  if (BOOTH_HOSTS.has(url.hostname)) {
    return 'invalid';
  }
  return null;
}

function matchSkeb(url: URL): KnownMatch {
  if (!SKEB_HOSTS.has(url.hostname)) {
    return null;
  }
  const parts = pathParts(url.pathname);
  const raw = parts.length === 1 ? parts[0] : null;
  const handle = raw?.startsWith('@') ? raw.slice(1) : null;
  if (!handle || !HANDLE.test(handle)) {
    return 'invalid';
  }
  return knownLink('skeb', `https://skeb.jp/@${handle}`);
}

function matchKofi(url: URL): KnownMatch {
  if (!KOFI_HOSTS.has(url.hostname)) {
    return null;
  }
  const parts = pathParts(url.pathname);
  const handle = parts.length === 1 ? parts[0] : null;
  if (
    !handle ||
    !HANDLE.test(handle) ||
    KOFI_RESERVED.has(handle.toLowerCase())
  ) {
    return 'invalid';
  }
  return knownLink('kofi', `https://ko-fi.com/${handle}`);
}

function matchPatreon(url: URL): KnownMatch {
  if (!PATREON_HOSTS.has(url.hostname)) {
    return null;
  }
  const parts = pathParts(url.pathname);
  const handle =
    parts.length === 1
      ? parts[0]
      : parts.length === 2 && parts[0] === 'c'
        ? parts[1]
        : null;
  if (
    !handle ||
    !HANDLE.test(handle) ||
    PATREON_RESERVED.has(handle.toLowerCase())
  ) {
    return 'invalid';
  }
  return knownLink('patreon', `https://www.patreon.com/${handle}`);
}

function matchFantia(url: URL): KnownMatch {
  if (!FANTIA_HOSTS.has(url.hostname)) {
    return null;
  }
  const parts = pathParts(url.pathname);
  const id = parts.length === 2 && parts[0] === 'fanclubs' ? parts[1] : null;
  if (!id || !NUMERIC_ID.test(id)) {
    return 'invalid';
  }
  return knownLink('fantia', `https://fantia.jp/fanclubs/${id}`);
}

function matchMelonbooks(url: URL): KnownMatch {
  if (!MELONBOOKS_HOSTS.has(url.hostname)) {
    return null;
  }
  const parts = pathParts(url.pathname);
  const circleId = url.searchParams.get('circle_id');
  if (
    parts.length !== 2 ||
    parts[0] !== 'circle' ||
    parts[1] !== 'index.php' ||
    !circleId ||
    !NUMERIC_ID.test(circleId)
  ) {
    return 'invalid';
  }
  return knownLink(
    'melonbooks',
    `https://www.melonbooks.co.jp/circle/index.php?circle_id=${circleId}`,
  );
}

function matchFanza(url: URL): KnownMatch {
  if (!FANZA_HOSTS.has(url.hostname)) {
    return null;
  }
  const match =
    /^\/(?:dc|mono)\/doujin\/-\/list\/=\/article=maker\/id=([0-9]+)(?:\/.*)?$/.exec(
      url.pathname,
    );
  const id = match?.[1];
  if (!id) {
    return 'invalid';
  }
  return knownLink(
    'fanza',
    `https://www.dmm.co.jp/dc/doujin/-/list/=/article=maker/id=${id}/`,
  );
}

const PLATFORM_MATCHERS = [
  matchPixiv,
  matchX,
  matchBluesky,
  matchMisskey,
  matchYoutube,
  matchInstagram,
  matchTwitch,
  matchGithub,
  matchFanbox,
  matchBooth,
  matchSkeb,
  matchKofi,
  matchPatreon,
  matchFantia,
  matchMelonbooks,
  matchFanza,
] as const;

function matchKnownPlatform(url: URL): NormalizeProfileLinkResult | null {
  for (const match of PLATFORM_MATCHERS) {
    const result = match(url);
    if (result === null) {
      continue;
    }
    if (result === 'invalid') {
      return invalid();
    }
    return result;
  }
  return null;
}

function isIpHost(hostname: string): boolean {
  return (
    IPV4.test(hostname) || hostname.includes(':') || hostname.startsWith('[')
  );
}

function isAsciiHost(hostname: string): boolean {
  for (const char of hostname) {
    if (char.charCodeAt(0) > 127) {
      return false;
    }
  }
  return true;
}

function customWebsite(url: URL): NormalizeProfileLinkResult {
  if (url.protocol !== 'https:') {
    return invalid();
  }
  if (url.username || url.password) {
    return invalid();
  }
  if (url.port && url.port !== '443') {
    return invalid();
  }

  const hostname = url.hostname.toLowerCase();
  if (
    hostname === 'localhost' ||
    hostname.endsWith('.localhost') ||
    isIpHost(hostname) ||
    !hostname.includes('.') ||
    !isAsciiHost(hostname)
  ) {
    return invalid();
  }

  const labels = hostLabels(hostname);
  if (labels.some((label) => label.startsWith('xn--'))) {
    return invalid();
  }
  const last = labels[labels.length - 1];
  if (!last || !TLD.test(last)) {
    return invalid();
  }
  if (SHORTENER_HOSTS.has(hostname) || BLOCKED_HOSTS.has(hostname)) {
    return invalid();
  }
  if (hasBrandLookalike(hostname)) {
    return invalid();
  }

  url.hash = '';
  const normalized = url.toString();
  if (normalized.length > PROFILE_LINK_URL_MAX) {
    return invalid();
  }
  return { url: normalized, platform: null, label: hostname };
}

/** Normalize one pasted profile URL. Known platforms are rebuilt from a template. */
export function normalizeProfileLink(
  input: unknown,
): NormalizeProfileLinkResult {
  if (typeof input !== 'string') {
    return invalid();
  }
  const trimmed = input.trim();
  if (trimmed.length === 0) {
    return invalid();
  }

  let parsed: URL;
  try {
    parsed = new URL(withScheme(trimmed));
  } catch {
    return invalid();
  }

  parsed.hostname = parsed.hostname.toLowerCase();
  const known = matchKnownPlatform(parsed);
  if (known) {
    if (!isNormalizedProfileLink(known)) {
      return known;
    }
    if (known.url.length > PROFILE_LINK_URL_MAX) {
      return invalid();
    }
    return known;
  }

  return customWebsite(parsed);
}

/** Normalize an ordered list. The first bad or duplicate link fails the list. */
export function normalizeProfileLinks(
  inputs: readonly unknown[],
): NormalizeProfileLinksResult {
  if (inputs.length > PROFILE_LINK_MAX) {
    return { ok: false, error: 'too_many_links' };
  }

  const links: NormalizedProfileLink[] = [];
  const seen = new Set<string>();
  for (const [index, input] of inputs.entries()) {
    const parsed = normalizeProfileLink(input);
    if (!isNormalizedProfileLink(parsed)) {
      return { ok: false, error: parsed.error, index };
    }
    if (seen.has(parsed.url)) {
      return { ok: false, error: 'duplicate_link', index };
    }
    seen.add(parsed.url);
    links.push(parsed);
  }
  return { ok: true, links };
}

function isProfilePlatform(value: string): value is ProfilePlatform {
  return PROFILE_PLATFORMS.some((platform) => platform === value);
}

export function profileLinkLabel(link: {
  url: string;
  platform: string | null;
}): string {
  if (link.platform && isProfilePlatform(link.platform)) {
    return PLATFORM_LABELS[link.platform];
  }
  try {
    return new URL(link.url).hostname;
  } catch {
    return link.url;
  }
}
