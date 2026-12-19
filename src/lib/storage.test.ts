import { fakeBrowser } from 'wxt/testing/fake-browser';
import { beforeEach, describe, expect, it } from 'vitest';
import { storage } from 'wxt/utils/storage';
import {
  debugOverlayItem,
  getDebugOverlay,
  getLanguage,
  getMode,
  languageItem,
  modeItem,
} from './storage';

describe('settings storage', () => {
  beforeEach(() => {
    fakeBrowser.reset();
  });

  it('uses the local:mode, local:preferredLanguage, and local:debugOverlay keys', () => {
    expect(modeItem.key).toBe('local:mode');
    expect(languageItem.key).toBe('local:preferredLanguage');
    expect(debugOverlayItem.key).toBe('local:debugOverlay');
  });

  it('defaults to Disabled, English, and debug overlay off', async () => {
    expect(await getMode()).toBe('disabled');
    expect(await getLanguage()).toBe('en');
    expect(await getDebugOverlay()).toBe(false);
  });

  it('round-trips a stored mode, language, and debug overlay', async () => {
    await modeItem.setValue('study');
    await languageItem.setValue('es');
    await debugOverlayItem.setValue(true);

    expect(await getMode()).toBe('study');
    expect(await getLanguage()).toBe('es');
    expect(await getDebugOverlay()).toBe(true);
    expect(await storage.getItem('local:mode')).toBe('study');
    expect(await storage.getItem('local:preferredLanguage')).toBe('es');
    expect(await storage.getItem('local:debugOverlay')).toBe(true);
  });

  it('reads an unknown mode as Disabled', async () => {
    await storage.setItem('local:mode', 'nope');

    expect(await getMode()).toBe('disabled');
  });

  it('reads an unknown language code as English', async () => {
    await storage.setItem('local:preferredLanguage', 'ja');

    expect(await getLanguage()).toBe('en');
  });

  it('reads a non-true debug overlay value as off', async () => {
    await storage.setItem('local:debugOverlay', 'yes');

    expect(await getDebugOverlay()).toBe(false);
  });
});
