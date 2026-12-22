import { describe, expect, it } from 'vitest';
import { accountReducer, type AccountState } from './useAccount';

const signedOut: AccountState = {
  session: null,
  accountForm: 'sign-in',
  username: '',
  email: '',
  password: '',
  confirmPassword: '',
  authError: null,
  authBusy: false,
  accountReady: true,
  draftRestored: false,
  pendingDraft: null,
};

describe('accountReducer', () => {
  it('restores the account draft only once', () => {
    const draft = {
      form: 'sign-up' as const,
      username: 'reader',
      email: 'reader@example.com',
    };
    const hydrated = accountReducer(
      { ...signedOut, session: undefined, accountReady: false },
      { type: 'hydrate', session: null, draft },
    );
    const typed = accountReducer(hydrated, {
      type: 'username',
      value: 'writer',
    });
    const refreshed = accountReducer(typed, {
      type: 'refreshSession',
      session: null,
    });

    expect(hydrated.username).toBe('reader');
    expect(hydrated.accountForm).toBe('sign-up');
    expect(refreshed.username).toBe('writer');
    expect(refreshed.draftRestored).toBe(true);
  });
});
