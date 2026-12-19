export const ILLUST_ATTRIBUTE = 'data-pixiv-lingo-illust';
export const PAGES_ATTRIBUTE = 'data-pixiv-lingo-pages';

export function applyDetectionMarkers(
  root: HTMLElement,
  illustId: string | null,
  pageCount: number,
): void {
  if (!illustId) {
    clearDetectionMarkers(root);
    console.debug('PixivLingo artwork: none');
    return;
  }

  root.setAttribute(ILLUST_ATTRIBUTE, illustId);
  root.setAttribute(PAGES_ATTRIBUTE, String(pageCount));
  console.debug(`PixivLingo artwork: ${illustId} (${pageCount} pages)`);
}

export function clearDetectionMarkers(root: HTMLElement): void {
  root.removeAttribute(ILLUST_ATTRIBUTE);
  root.removeAttribute(PAGES_ATTRIBUTE);
}
