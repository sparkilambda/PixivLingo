import { describe, expect, it, vi } from 'vitest';
import {
  bindOverlayKeyboardIsolation,
  isolateOverlayKeyboard,
} from './keyboard';

describe('isolateOverlayKeyboard', () => {
  it('stops typing keys and leaves Escape alone', () => {
    const arrow = {
      key: 'ArrowLeft',
      stopPropagation: vi.fn(),
    };
    isolateOverlayKeyboard(arrow);
    expect(arrow.stopPropagation).toHaveBeenCalledOnce();

    const escape = {
      key: 'Escape',
      stopPropagation: vi.fn(),
    };
    isolateOverlayKeyboard(escape);
    expect(escape.stopPropagation).not.toHaveBeenCalled();
  });
});

describe('bindOverlayKeyboardIsolation', () => {
  it('keeps arrow keys from reaching a document shortcut listener', () => {
    const form = document.createElement('form');
    const field = document.createElement('textarea');
    form.append(field);
    document.body.append(form);

    const onPageKey = vi.fn();
    document.addEventListener('keydown', onPageKey);
    const unbind = bindOverlayKeyboardIsolation(form);

    field.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }),
    );
    expect(onPageKey).not.toHaveBeenCalled();

    field.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
    );
    expect(onPageKey).toHaveBeenCalledOnce();

    unbind();
    document.removeEventListener('keydown', onPageKey);
    form.remove();
  });
});
