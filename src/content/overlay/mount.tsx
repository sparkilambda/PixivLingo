import { createRoot, type Root } from 'react-dom/client';
import type { ContentScriptContext } from 'wxt/utils/content-script-context';
import { createShadowRootUi } from 'wxt/utils/content-script-ui/shadow-root';
import { Overlay, type OverlayProps } from './Overlay';

export const OVERLAY_HOST_NAME = 'pixiv-lingo-overlay';
export const OVERLAY_Z_INDEX = 2_147_483_646;

// WXT resets the shadow host with `:host { all: initial !important }`, which
// drops the inline z-index that `createShadowRootUi` writes. Pixiv's manga
// reader is `position: fixed; z-index: 12`, so the host has to restore its
// stacking from inside the shadow tree, where `!important` can beat that reset.
const OVERLAY_HOST_CSS = `:host {
  position: relative !important;
  z-index: ${OVERLAY_Z_INDEX} !important;
  display: block !important;
  width: 0 !important;
  height: 0 !important;
  overflow: visible !important;
  pointer-events: none !important;
}`;

export type OverlayHandle = {
  update: (state: OverlayProps) => void;
  remove: () => void;
};

type MountedOverlay = {
  root: Root;
};

export async function mountOverlay(
  ctx: ContentScriptContext,
): Promise<OverlayHandle> {
  let pending: OverlayProps = { regions: [] };
  let removed = false;

  const ui = await createShadowRootUi<MountedOverlay>(ctx, {
    name: OVERLAY_HOST_NAME,
    position: 'modal',
    zIndex: OVERLAY_Z_INDEX,
    css: OVERLAY_HOST_CSS,
    onMount(uiContainer, _shadow, shadowHost) {
      shadowHost.style.pointerEvents = 'none';
      uiContainer.style.pointerEvents = 'none';
      const app = document.createElement('div');
      uiContainer.append(app);
      const root = createRoot(app);
      root.render(<Overlay {...pending} />);
      return { root };
    },
    onRemove(mounted) {
      mounted?.root.unmount();
    },
  });

  ui.mount();

  return {
    update(state) {
      pending = state;
      ui.mounted?.root.render(<Overlay {...pending} />);
    },
    remove() {
      if (removed) {
        return;
      }
      removed = true;
      ui.remove();
    },
  };
}
