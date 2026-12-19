import { createRoot, type Root } from 'react-dom/client';
import type { ContentScriptContext } from 'wxt/utils/content-script-context';
import { createShadowRootUi } from 'wxt/utils/content-script-ui/shadow-root';
import { Overlay, type OverlayProps } from './Overlay';

export const OVERLAY_HOST_NAME = 'pixiv-lingo-overlay';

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
  let pending: OverlayProps = { regions: [], debug: false };
  let removed = false;

  const ui = await createShadowRootUi<MountedOverlay>(ctx, {
    name: OVERLAY_HOST_NAME,
    position: 'modal',
    zIndex: 2_147_483_646,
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
