import overlayCss from './style.css?inline';
import { artworkLikeSlot } from '../pixiv';

export const REQUEST_HOST_NAME = 'pixiv-lingo-request';

const HOST_CSS = `:host {
  all: initial;
  display: inline-flex !important;
  align-items: center !important;
  position: relative !important;
  height: 32px !important;
  margin-right: 12px !important;
  overflow: visible !important;
  pointer-events: auto !important;
  vertical-align: middle !important;
}`;

export type RequestHostMount = {
  host: HTMLElement;
  root: ShadowRoot;
  container: HTMLElement;
};

let current: RequestHostMount | null = null;
let currentLike: HTMLButtonElement | null = null;
let observer: MutationObserver | null = null;
const listeners = new Set<() => void>();

function emit(): void {
  for (const listener of listeners) {
    listener();
  }
}

export function subscribeRequestHost(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getRequestHostSnapshot(): RequestHostMount | null {
  return current;
}

function placeHost(host: HTMLElement, like: HTMLButtonElement): boolean {
  const slot = artworkLikeSlot(like);
  if (!slot) {
    return false;
  }
  const placed = slot.reverse
    ? host.parentElement === slot.bar &&
      host.previousElementSibling === slot.anchor
    : host.parentElement === slot.bar &&
      host.nextElementSibling === slot.anchor;
  if (!placed) {
    if (slot.reverse) {
      slot.anchor.after(host);
    } else {
      slot.bar.insertBefore(host, slot.anchor);
    }
  }
  return true;
}

function watchHost(): void {
  observer?.disconnect();
  observer = new MutationObserver(() => {
    if (!current || !currentLike?.isConnected) {
      return;
    }
    placeHost(current.host, currentLike);
  });
  observer.observe(document.documentElement, {
    childList: true,
    subtree: true,
  });
}

export function requestHostButton(): HTMLButtonElement | null {
  const button = current?.root.querySelector('.pixiv-lingo-request');
  return button instanceof HTMLButtonElement ? button : null;
}

export function requestHostContains(node: EventTarget | null): boolean {
  if (!current || !(node instanceof Node)) {
    return false;
  }
  return (
    current.host === node ||
    current.root === node ||
    current.host.contains(node) ||
    current.root.contains(node)
  );
}

export function ensureRequestHost(
  like: HTMLButtonElement,
  color: string,
): RequestHostMount | null {
  if (!artworkLikeSlot(like)) {
    return null;
  }

  if (!current) {
    const host = document.createElement(REQUEST_HOST_NAME);
    const root = host.attachShadow({ mode: 'open' });
    const style = document.createElement('style');
    style.textContent = `${HOST_CSS}\n${overlayCss}`;
    const container = document.createElement('div');
    root.append(style, container);
    current = { host, root, container };
    watchHost();
    emit();
  }

  currentLike = like;
  current.host.style.color = color;
  if (!placeHost(current.host, like)) {
    removeRequestHost();
    return null;
  }
  return current;
}

export function removeRequestHost(): void {
  if (!current && !observer) {
    return;
  }
  observer?.disconnect();
  observer = null;
  current?.host.remove();
  current = null;
  currentLike = null;
  emit();
}
