import overlayCss from '../overlay/style.css?inline';
import { languageNames, type LanguageCode } from '../../lib/languages';
import { thumbnailTagSlot } from '../pixiv';

export const TAG_HOST_NAME = 'pixiv-lingo-tag';

const HOST_CSS = `:host {
  all: initial;
  position: absolute !important;
  left: 4px !important;
  bottom: 4px !important;
  z-index: 2 !important;
  display: block !important;
  max-width: calc(100% - 8px) !important;
  pointer-events: none !important;
}`;

const POSITION_ATTR = 'data-pixiv-lingo-tag-position';

export function tagLanguages(
  available: readonly string[],
  preferred: readonly LanguageCode[],
): LanguageCode[] {
  const have = new Set(available);
  const codes: LanguageCode[] = [];
  const seen = new Set<LanguageCode>();
  for (const code of preferred) {
    if (!have.has(code) || seen.has(code)) {
      continue;
    }
    seen.add(code);
    codes.push(code);
  }
  return codes;
}

export function translatedLabel(codes: readonly LanguageCode[]): string {
  return `Translated: ${codes.map((code) => languageNames(code).english).join(', ')}`;
}

function ensurePositioned(slot: HTMLElement): void {
  if (getComputedStyle(slot).position !== 'static') {
    return;
  }
  if (!slot.hasAttribute(POSITION_ATTR)) {
    slot.setAttribute(POSITION_ATTR, slot.style.position);
  }
  slot.style.position = 'relative';
}

function restorePosition(slot: HTMLElement): void {
  if (!slot.hasAttribute(POSITION_ATTR)) {
    return;
  }
  slot.style.position = slot.getAttribute(POSITION_ATTR) ?? '';
  slot.removeAttribute(POSITION_ATTR);
}

function renderPills(root: ShadowRoot, codes: readonly LanguageCode[]): void {
  const group = root.querySelector('.pixiv-lingo-listing-tags');
  if (!(group instanceof HTMLElement)) {
    return;
  }
  const label = translatedLabel(codes);
  const next = codes.map((code) => code.toUpperCase()).join(' ');
  const current = [...group.querySelectorAll('.pixiv-lingo-listing-tag')]
    .map((pill) => pill.textContent)
    .join(' ');
  if (current === next && group.getAttribute('aria-label') === label) {
    return;
  }
  group.setAttribute('aria-label', label);
  group.setAttribute('title', label);
  group.replaceChildren(
    ...codes.map((code) => {
      const pill = document.createElement('span');
      pill.className = 'pixiv-lingo-listing-tag';
      pill.setAttribute('aria-hidden', 'true');
      pill.textContent = code.toUpperCase();
      return pill;
    }),
  );
}

export function mountListingTag(
  anchor: HTMLAnchorElement,
  img: HTMLImageElement,
  illustId: string,
  codes: readonly LanguageCode[],
): HTMLElement {
  const slot = thumbnailTagSlot(anchor, img);
  ensurePositioned(slot);
  const existing = slot.querySelector(
    `${TAG_HOST_NAME}[data-illust-id="${illustId}"]`,
  );
  if (existing instanceof HTMLElement && existing.shadowRoot) {
    renderPills(existing.shadowRoot, codes);
    return existing;
  }

  const host = document.createElement(TAG_HOST_NAME);
  host.dataset.illustId = illustId;
  const root = host.attachShadow({ mode: 'open' });
  const style = document.createElement('style');
  style.textContent = `${HOST_CSS}\n${overlayCss}`;
  const group = document.createElement('div');
  group.className = 'pixiv-lingo-listing-tags';
  group.setAttribute('role', 'group');
  root.append(style, group);
  renderPills(root, codes);
  slot.append(host);
  return host;
}

export function removeListingTag(host: HTMLElement): void {
  const slot = host.parentElement;
  host.remove();
  if (slot && !slot.querySelector(TAG_HOST_NAME)) {
    restorePosition(slot);
  }
}

export function removeAllListingTags(root: ParentNode = document): void {
  for (const host of root.querySelectorAll(TAG_HOST_NAME)) {
    if (host instanceof HTMLElement) {
      removeListingTag(host);
    }
  }
}
