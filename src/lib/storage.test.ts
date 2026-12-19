import { fakeBrowser } from 'wxt/testing/fake-browser';
import { beforeEach, describe, expect, it } from 'vitest';
import { storage } from 'wxt/utils/storage';
import { getLanguage, getMode, languageItem, modeItem } from './storage';

describe('settings storage', () => {
  beforeEach(() => {
    fakeBrowser.reset();
  });

  it('uses the local:mode and local:preferredLanguage keys', () => {
    expect(modeItem.key).toBe('local:mode');
    expect(languageItem.key).toBe('local:preferredLanguage');
  });

  it('defaults to Disabled and English', async () => {
    expect(await getMode()).toBe('disabled');
    expect(await getLanguage()).toBe('en');
  });

  it('round-trips a stored mode and language', async () => {
    await modeItem.setValue('study');
    await languageItem.setValue('es');

    expect(await getMode()).toBe('study');
    expect(await getLanguage()).toBe('es');
    expect(await storage.getItem('local:mode')).toBe('study');
    expect(await storage.getItem('local:preferredLanguage')).toBe('es');
  });

  it('reads an unknown mode as Disabled', async () => {
    await storage.setItem('local:mode', 'nope');

    expect(await getMode()).toBe('disabled');
  });

  it('reads an unknown language code as English', async () => {
    await storage.setItem('local:preferredLanguage', 'ja');

    expect(await getLanguage()).toBe('en');
  });
});
