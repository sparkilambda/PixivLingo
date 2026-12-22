import { fakeBrowser } from 'wxt/testing/fake-browser';
import { beforeEach, describe, expect, it } from 'vitest';
import { storage } from 'wxt/utils/storage';
import {
  accountDraftItem,
  authSessionCheckedAtItem,
  debugOverlayItem,
  getAccountDraft,
  getAuthSessionCheckedAt,
  getDebugOverlay,
  getLanguage,
  getLanguages,
  getMode,
  getMockSubmissions,
  getProviderSource,
  getSession,
  getVotes,
  languageItem,
  languagesItem,
  modeItem,
  mockSubmissionsItem,
  providerSourceItem,
  sessionItem,
  votesItem,
} from './storage';

describe('settings storage', () => {
  beforeEach(() => {
    fakeBrowser.reset();
  });

  it('uses the local:mode, local:preferredLanguage, local:preferredLanguages, local:debugOverlay, and local:votes keys', () => {
    expect(modeItem.key).toBe('local:mode');
    expect(languageItem.key).toBe('local:preferredLanguage');
    expect(languagesItem.key).toBe('local:preferredLanguages');
    expect(debugOverlayItem.key).toBe('local:debugOverlay');
    expect(votesItem.key).toBe('local:votes');
    expect(providerSourceItem.key).toBe('local:providerSource');
    expect(sessionItem.key).toBe('local:session');
    expect(accountDraftItem.key).toBe('session:accountDraft');
    expect(authSessionCheckedAtItem.key).toBe('session:authSessionCheckedAt');
    expect(mockSubmissionsItem.key).toBe('local:mockSubmissions');
  });

  it('defaults to Disabled, English, and debug overlay off', async () => {
    expect(await getMode()).toBe('disabled');
    expect(await getLanguage()).toBe('en');
    expect(await getLanguages()).toEqual(['en']);
    expect(await getDebugOverlay()).toBe(false);
    expect(await getVotes()).toEqual({});
    expect(await getProviderSource()).toBe('mock');
    expect(await getSession()).toBeNull();
    expect(await getAccountDraft()).toBeNull();
    expect(await getMockSubmissions()).toEqual({
      regions: [],
      candidates: [],
    });
  });

  it('round-trips a stored mode, language, and debug overlay', async () => {
    await modeItem.setValue('study');
    await languageItem.setValue('es');
    await languagesItem.setValue(['pt', 'es']);
    await debugOverlayItem.setValue(true);
    await votesItem.setValue({ '111-c-en': 1, '111-c-pt': -1 });

    expect(await getMode()).toBe('study');
    expect(await getLanguage()).toBe('es');
    expect(await getLanguages()).toEqual(['pt', 'es']);
    expect(await getDebugOverlay()).toBe(true);
    expect(await getVotes()).toEqual({ '111-c-en': 1, '111-c-pt': -1 });
    expect(await storage.getItem('local:mode')).toBe('study');
    expect(await storage.getItem('local:preferredLanguage')).toBe('es');
    expect(await storage.getItem('local:preferredLanguages')).toEqual([
      'pt',
      'es',
    ]);
    expect(await storage.getItem('local:debugOverlay')).toBe(true);
    expect(await storage.getItem('local:votes')).toEqual({
      '111-c-en': 1,
      '111-c-pt': -1,
    });
  });

  it('reads an unknown mode as Disabled', async () => {
    await storage.setItem('local:mode', 'nope');

    expect(await getMode()).toBe('disabled');
  });

  it('reads an unknown language code as English', async () => {
    await storage.setItem('local:preferredLanguage', 'ja');

    expect(await getLanguage()).toBe('en');
  });

  it('drops unknown and duplicate language codes', async () => {
    await storage.setItem('local:preferredLanguages', [
      'pt',
      'ja',
      'pt',
      'es',
      'en',
    ]);

    expect(await getLanguages()).toEqual(['pt', 'es', 'en']);
  });

  it('reads an empty language list as English', async () => {
    await storage.setItem('local:preferredLanguages', []);

    expect(await getLanguages()).toEqual(['en']);
  });

  it('reads a missing language list from the legacy preferred language', async () => {
    await storage.setItem('local:preferredLanguage', 'es');

    expect(await getLanguages()).toEqual(['es']);
    expect(await storage.getItem('local:preferredLanguage')).toBe('es');
  });

  it('reads an unknown legacy language as English', async () => {
    await storage.setItem('local:preferredLanguage', 'ja');

    expect(await getLanguages()).toEqual(['en']);
  });

  it('prefers the language list over the legacy preferred language', async () => {
    await storage.setItem('local:preferredLanguage', 'es');
    await storage.setItem('local:preferredLanguages', ['pt']);

    expect(await getLanguages()).toEqual(['pt']);
  });

  it('reads a non-true debug overlay value as off', async () => {
    await storage.setItem('local:debugOverlay', 'yes');

    expect(await getDebugOverlay()).toBe(false);
  });

  it('reads an unknown provider source as mock', async () => {
    await storage.setItem('local:providerSource', 'cloud');

    expect(await getProviderSource()).toBe('mock');
  });

  it('round-trips a stored session and drops a malformed one', async () => {
    await sessionItem.setValue({
      token: 'abc',
      userId: 'user-1',
      username: 'reader',
      email: 'reader@example.com',
      expiresAt: '2026-12-20T00:00:00.000Z',
      role: 'user',
    });

    expect(await getSession()).toEqual({
      token: 'abc',
      userId: 'user-1',
      username: 'reader',
      email: 'reader@example.com',
      expiresAt: '2026-12-20T00:00:00.000Z',
      role: 'user',
    });

    await storage.setItem('local:session', {
      token: 'abc',
      userId: 'user-1',
      username: 'reader',
      email: 'reader@example.com',
      expiresAt: '2026-12-20T00:00:00.000Z',
    });
    expect(await getSession()).toEqual({
      token: 'abc',
      userId: 'user-1',
      username: 'reader',
      email: 'reader@example.com',
      expiresAt: '2026-12-20T00:00:00.000Z',
      role: 'user',
    });

    await storage.setItem('local:session', {
      token: 'abc',
      userId: 'user-1',
      email: 'reader@example.com',
      expiresAt: '2026-12-20T00:00:00.000Z',
      role: 'user',
    });
    expect(await getSession()).toBeNull();
  });

  it('keeps a sign-in or create-account draft and drops a malformed one', async () => {
    await accountDraftItem.setValue({
      form: 'sign-up',
      username: 'Reader',
      email: 'reader@example.com',
      password: 'horses',
      confirmPassword: 'horses',
    });

    expect(await getAccountDraft()).toEqual({
      form: 'sign-up',
      username: 'reader',
      email: 'reader@example.com',
      password: 'horses',
      confirmPassword: 'horses',
    });

    await storage.setItem('session:accountDraft', {
      username: 'Reader',
      email: '',
      password: 'horses',
      confirmPassword: '',
    });
    expect(await getAccountDraft()).toEqual({
      form: 'sign-in',
      username: 'reader',
      email: '',
      password: 'horses',
      confirmPassword: '',
    });

    await storage.setItem('session:accountDraft', { username: 'reader' });
    expect(await getAccountDraft()).toBeNull();
  });

  it('keeps a session check timestamp and drops a malformed one', async () => {
    expect(await getAuthSessionCheckedAt()).toBeNull();

    await authSessionCheckedAtItem.setValue(1_767_000_000_000);
    expect(await getAuthSessionCheckedAt()).toBe(1_767_000_000_000);

    await storage.setItem('session:authSessionCheckedAt', 'soon');
    expect(await getAuthSessionCheckedAt()).toBeNull();
  });

  it('drops malformed mock submissions', async () => {
    await storage.setItem('local:mockSubmissions', {
      regions: [
        {
          id: 'mock-r-1',
          illustId: '111',
          pageIndex: 0,
          box: { x: 0.1, y: 0.1, width: 0.2, height: 0.1 },
          original: 'テスト',
        },
        { id: 'bad' },
      ],
      candidates: [{ id: 'nope' }],
    });

    expect(await getMockSubmissions()).toEqual({
      regions: [
        {
          id: 'mock-r-1',
          illustId: '111',
          pageIndex: 0,
          box: { x: 0.1, y: 0.1, width: 0.2, height: 0.1 },
          original: 'テスト',
        },
      ],
      candidates: [],
    });
  });

  it('drops vote values that are not 1 or -1', async () => {
    await storage.setItem('local:votes', {
      '111-c-en': 1,
      '111-c-pt': 0,
      '111-c-es': 'up',
    });

    expect(await getVotes()).toEqual({ '111-c-en': 1 });
  });
});
