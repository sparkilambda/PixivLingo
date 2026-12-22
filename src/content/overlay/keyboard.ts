/** Keep overlay typing keys from reaching Pixiv page shortcuts. */
export function isolateOverlayKeyboard(event: {
  key: string;
  stopPropagation: () => void;
}): void {
  if (event.key === 'Escape') {
    return;
  }
  event.stopPropagation();
}

export function bindOverlayKeyboardIsolation(target: EventTarget): () => void {
  const isolate = (event: Event) => {
    if (!('key' in event) || typeof event.key !== 'string') {
      return;
    }
    isolateOverlayKeyboard({
      key: event.key,
      stopPropagation: () => {
        event.stopPropagation();
      },
    });
  };
  target.addEventListener('keydown', isolate);
  target.addEventListener('keyup', isolate);
  return () => {
    target.removeEventListener('keydown', isolate);
    target.removeEventListener('keyup', isolate);
  };
}
