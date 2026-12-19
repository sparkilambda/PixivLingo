import type { ContentScriptContext } from 'wxt/utils/content-script-context';
import { getMode, modeItem, parseMode } from '../lib/storage';
import { applyMode, MODE_ATTRIBUTE } from './mode';

export async function startContent(ctx: ContentScriptContext): Promise<void> {
  const root = document.documentElement;
  const initial = await getMode();

  if (initial !== 'disabled') {
    applyMode(root, initial);
  }

  const unwatch = modeItem.watch((value) => {
    applyMode(root, parseMode(value));
  });

  ctx.onInvalidated(() => {
    unwatch();
    root.removeAttribute(MODE_ATTRIBUTE);
  });
}
