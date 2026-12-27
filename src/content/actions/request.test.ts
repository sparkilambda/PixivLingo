import { describe, expect, it, vi } from 'vitest';
import type { LanguageCode } from '../../lib/languages';
import { createContentState, resetPage } from '../state';
import type { StateStore } from './load';
import {
  loadRequests,
  requestCount,
  shownRequestLanguage,
  submitRequest,
} from './request';

vi.mock('../../lib/messages/client', () => ({
  requestRequests: vi.fn(),
  sendSetRequest: vi.fn(),
}));

const { requestRequests, sendSetRequest } =
  await import('../../lib/messages/client');

function storeWith(
  patch: Partial<ReturnType<typeof createContentState>> = {},
): StateStore {
  let state = {
    ...createContentState(),
    currentMode: 'translation' as const,
    currentIllustId: '111',
    languages: ['en', 'es'] satisfies LanguageCode[],
    ...patch,
  };
  return {
    get: () => state,
    set: (next) => {
      state = next;
    },
  };
}

describe('shownRequestLanguage', () => {
  it('uses the primary language until the user has a request', () => {
    expect(shownRequestLanguage(null, ['pt', 'en'])).toBe('pt');
    expect(
      shownRequestLanguage({ counts: { en: 3 }, mine: null }, ['pt', 'en']),
    ).toBe('pt');
  });

  it('uses the user request language once it is set', () => {
    expect(
      shownRequestLanguage({ counts: { es: 2 }, mine: 'es' }, ['en']),
    ).toBe('es');
    expect(requestCount({ counts: { es: 2 }, mine: 'es' }, 'es')).toBe(2);
  });
});

describe('submitRequest', () => {
  it('switches the shown language and closes the form on success', async () => {
    vi.mocked(sendSetRequest).mockResolvedValue({
      ok: true,
      value: { counts: { es: 2 }, mine: 'es' },
    });
    const store = storeWith({
      request: {
        data: { counts: { en: 3 }, mine: null },
        formOpen: true,
        pending: false,
        message: null,
      },
    });

    await submitRequest(store, 'es');

    expect(store.get().request).toEqual({
      data: { counts: { es: 2 }, mine: 'es' },
      formOpen: false,
      pending: false,
      message: null,
    });
    expect(shownRequestLanguage(store.get().request.data, ['en'])).toBe('es');
  });

  it('keeps the form open when the write fails', async () => {
    vi.mocked(sendSetRequest).mockResolvedValue({
      ok: false,
      error: 'rate_limited',
    });
    const store = storeWith({
      request: {
        data: { counts: { en: 3 }, mine: null },
        formOpen: true,
        pending: false,
        message: null,
      },
    });

    await submitRequest(store, 'en');

    expect(store.get().request.formOpen).toBe(true);
    expect(store.get().request.message).toContain('too many times');
    expect(store.get().request.data).toEqual({ counts: { en: 3 }, mine: null });
  });

  it('ignores a late response after the user leaves the artwork', async () => {
    let release:
      | ((value: {
          ok: true;
          value: { counts: { es: number }; mine: 'es' };
        }) => void)
      | undefined;
    vi.mocked(sendSetRequest).mockImplementation(
      () =>
        new Promise((resolve) => {
          release = resolve;
        }),
    );
    const store = storeWith({
      request: {
        data: { counts: { en: 3 }, mine: null },
        formOpen: true,
        pending: false,
        message: null,
      },
    });

    const pending = submitRequest(store, 'es');
    store.set(resetPage(store.get()));
    release?.({ ok: true, value: { counts: { es: 1 }, mine: 'es' } });
    await pending;

    expect(store.get().request.data).toBeNull();
    expect(store.get().currentIllustId).toBeNull();
  });
});

describe('loadRequests', () => {
  it('stores the counts for the current artwork', async () => {
    vi.mocked(requestRequests).mockResolvedValue({
      ok: true,
      value: { counts: { en: 3, es: 1 }, mine: null },
    });
    const store = storeWith();
    await loadRequests(store, '111');
    expect(store.get().request.data).toEqual({
      counts: { en: 3, es: 1 },
      mine: null,
    });
  });
});
