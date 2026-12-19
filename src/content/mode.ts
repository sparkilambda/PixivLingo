import type { Mode } from '../lib/storage';

export const MODE_ATTRIBUTE = 'data-pixiv-lingo-mode';

export function applyMode(root: HTMLElement, mode: Mode): void {
  if (mode === 'disabled') {
    root.removeAttribute(MODE_ATTRIBUTE);
    return;
  }

  root.setAttribute(MODE_ATTRIBUTE, mode);
  console.debug(`PixivLingo mode: ${mode}`);
}
