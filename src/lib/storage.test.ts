import { fakeBrowser } from 'wxt/testing/fake-browser';
import { beforeEach, describe, expect, it } from 'vitest';
import { storage } from 'wxt/utils/storage';
import {
  accountDraftItem,
  authSessionCheckedAtItem,
  getAccountDraft,
  getAuthSessionCheckedAt,
  getLanguages,
  getMode,
  getMockSubmissions,
  getSession,
  getVotes,
  KEYS,
  languagesItem,
  modeItem,
  mockRequestsItem,
  mockPostsItem,
  browseShowR18Item,
  getBrowseShowR18,
  setBrowseShowR18,
  mockSubmissionsItem,
  sessionItem,
  votesItem,
} from './storage';

describe('settings storage', () => {
  beforeEach(() => {
    fakeBrowser.reset();
  });

  it('uses the KEYS object for every stored item', () => {
    expect(modeItem.key).toBe(KEYS.mode);
    expect(languagesItem.key).toBe(KEYS.preferredLanguages);
    expect(votesItem.key).toBe(KEYS.votes);
    expect(sessionItem.key).toBe(KEYS.session);
    expect(accountDraftItem.key).toBe(KEYS.accountDraft);
    expect(authSessionCheckedAtItem.key).toBe(KEYS.authSessionCheckedAt);
    expect(mockSubmissionsItem.key).toBe(KEYS.mockSubmissions);
    expect(mockRequestsItem.key).toBe(KEYS.mockRequests);
    expect(mockPostsItem.key).toBe(KEYS.mockPosts);
    expect(browseShowR18Item.key).toBe(KEYS.browseShowR18);
  });

  it('defaults browse R-18 thumbnails to hidden', async () => {
    expect(await getBrowseShowR18()).toBe(false);
    await setBrowseShowR18(true);
    expect(await getBrowseShowR18()).toBe(true);
  });

  it('defaults to Translation and English', async () => {
    expect(await getMode()).toBe('translation');
    expect(await getLanguages()).toEqual(['en']);
    expect(await getVotes()).toEqual({});
    expect(await getSession()).toBeNull();
    expect(await getAccountDraft()).toBeNull();
    expect(await getMockSubmissions()).toEqual({
      regions: [],
      candidates: [],
    });
  });

  it('round-trips a stored mode and language list', async () => {
    await modeItem.setValue('study');
    await languagesItem.setValue(['pt', 'es']);
    await votesItem.setValue({ '111-c-en': 1, '111-c-pt': -1 });

    expect(await getMode()).toBe('study');
    expect(await getLanguages()).toEqual(['pt', 'es']);
    expect(await getVotes()).toEqual({ '111-c-en': 1, '111-c-pt': -1 });
    expect(await storage.getItem('local:mode')).toBe('study');
    expect(await storage.getItem('local:preferredLanguages')).toEqual([
      'pt',
      'es',
    ]);
    expect(await storage.getItem('local:votes')).toEqual({
      '111-c-en': 1,
      '111-c-pt': -1,
    });
  });

  it('reads an unknown mode as Translation', async () => {
    await storage.setItem('local:mode', 'nope');

    expect(await getMode()).toBe('translation');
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

  it('keeps a catalogue language that was not in the old fixed list', async () => {
    await storage.setItem('local:preferredLanguages', ['fr', 'en']);

    expect(await getLanguages()).toEqual(['fr', 'en']);
  });

  it('reads an empty language list as English', async () => {
    await storage.setItem('local:preferredLanguages', []);

    expect(await getLanguages()).toEqual(['en']);
  });

  it('migrates a missing language list from the legacy preferred language', async () => {
    await storage.setItem('local:preferredLanguage', 'es');

    expect(await getLanguages()).toEqual(['es']);
    expect(await storage.getItem('local:preferredLanguages')).toEqual(['es']);
    expect(await storage.getItem('local:preferredLanguage')).toBeNull();
    expect(await getLanguages()).toEqual(['es']);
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
    });

    expect(await getAccountDraft()).toEqual({
      form: 'sign-up',
      username: 'reader',
      email: 'reader@example.com',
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
    });

    await storage.setItem('session:accountDraft', {
      password: 'horses',
      confirmPassword: 'horses',
    });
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
