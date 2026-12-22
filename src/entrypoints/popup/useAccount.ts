import { useEffect, useLayoutEffect, useReducer, useRef } from 'react';
import type { AuthErrorCode } from '../../lib/auth';
import {
  requestAuthSession,
  signInAuth,
  signOutAuth,
  signUpAuth,
} from '../../lib/messages';
import {
  accountDraftItem,
  getAccountDraft,
  getSession,
  type AccountForm,
  type PublicSession,
} from '../../lib/storage';

const AUTH_ERRORS: Record<AuthErrorCode, string> = {
  invalid_username:
    'Usernames are 3 to 32 characters: letters, numbers, and underscores.',
  invalid_email: 'Enter a valid email address.',
  invalid_password: 'Use a password of 6 to 128 characters.',
  username_taken: 'That username is already taken.',
  email_taken: 'That email address is already used.',
  invalid_credentials: 'That username or password is wrong.',
  locked: 'Too many sign-in attempts. Try again in 15 minutes.',
  unauthorized: 'Sign in again.',
  unavailable: 'Could not reach the sign-in server.',
};

export type AccountState = {
  session: PublicSession | null | undefined;
  accountForm: AccountForm;
  username: string;
  email: string;
  password: string;
  confirmPassword: string;
  authError: string | null;
  authBusy: boolean;
  accountReady: boolean;
  draftRestored: boolean;
  pendingDraft: Awaited<ReturnType<typeof getAccountDraft>>;
};

type AccountAction =
  | {
      type: 'hydrate';
      session: PublicSession | null;
      draft: Awaited<ReturnType<typeof getAccountDraft>>;
    }
  | { type: 'refreshSession'; session: PublicSession | null }
  | { type: 'showForm'; form: AccountForm }
  | { type: 'username'; value: string }
  | { type: 'email'; value: string }
  | { type: 'password'; value: string }
  | { type: 'confirmPassword'; value: string }
  | { type: 'authStart' }
  | { type: 'authError'; message: string }
  | { type: 'signedIn'; session: PublicSession }
  | { type: 'signedOut' };

const INITIAL_ACCOUNT: AccountState = {
  session: undefined,
  accountForm: 'sign-in',
  username: '',
  email: '',
  password: '',
  confirmPassword: '',
  authError: null,
  authBusy: false,
  accountReady: false,
  draftRestored: false,
  pendingDraft: null,
};

function restoreDraft(
  state: AccountState,
  draft: Awaited<ReturnType<typeof getAccountDraft>>,
): AccountState {
  if (state.draftRestored || !draft) {
    return { ...state, draftRestored: true };
  }
  return {
    ...state,
    accountForm: draft.form,
    username: draft.username,
    email: draft.email,
    draftRestored: true,
  };
}

export function accountReducer(
  state: AccountState,
  action: AccountAction,
): AccountState {
  switch (action.type) {
    case 'hydrate': {
      const next = {
        ...state,
        session: action.session,
        accountReady: true,
        pendingDraft: action.draft,
      };
      return action.session ? next : restoreDraft(next, action.draft);
    }
    case 'refreshSession': {
      const next = { ...state, session: action.session };
      return action.session ? next : restoreDraft(next, state.pendingDraft);
    }
    case 'showForm':
      return { ...state, accountForm: action.form, authError: null };
    case 'username':
      return { ...state, username: action.value.toLowerCase() };
    case 'email':
      return { ...state, email: action.value };
    case 'password':
      return { ...state, password: action.value };
    case 'confirmPassword':
      return { ...state, confirmPassword: action.value };
    case 'authStart':
      return { ...state, authBusy: true, authError: null };
    case 'authError':
      return { ...state, authBusy: false, authError: action.message };
    case 'signedIn':
      return {
        ...state,
        session: action.session,
        password: '',
        confirmPassword: '',
        authBusy: false,
        authError: null,
      };
    case 'signedOut':
      return {
        ...INITIAL_ACCOUNT,
        session: null,
        accountReady: true,
        draftRestored: true,
      };
  }
}

export function useAccount() {
  const [state, dispatch] = useReducer(accountReducer, INITIAL_ACCOUNT);
  const authErrorRef = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    let cancelled = false;

    void Promise.all([getSession(), getAccountDraft()]).then(
      ([storedSession, draft]) => {
        if (cancelled) {
          return;
        }
        dispatch({ type: 'hydrate', session: storedSession, draft });

        void requestAuthSession().then((freshSession) => {
          if (cancelled) {
            return;
          }
          dispatch({ type: 'refreshSession', session: freshSession });
        });
      },
    );

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!state.accountReady || state.session) {
      return;
    }

    const empty = state.username.length === 0 && state.email.length === 0;
    void accountDraftItem.setValue(
      empty
        ? null
        : {
            form: state.accountForm,
            username: state.username,
            email: state.email,
          },
    );
  }, [
    state.accountReady,
    state.session,
    state.accountForm,
    state.username,
    state.email,
  ]);

  useLayoutEffect(() => {
    if (!state.authError) {
      return;
    }
    authErrorRef.current?.scrollIntoView({ block: 'nearest' });
  }, [state.authError]);

  const signIn = async () => {
    dispatch({ type: 'authStart' });
    const result = await signInAuth(state.username, state.password);
    if (!result.ok) {
      dispatch({ type: 'authError', message: AUTH_ERRORS[result.error] });
      return;
    }
    dispatch({ type: 'signedIn', session: result.value });
    await accountDraftItem.setValue(null);
  };

  const signUp = async () => {
    if (state.password !== state.confirmPassword) {
      dispatch({
        type: 'authError',
        message: 'Those passwords do not match.',
      });
      return;
    }
    dispatch({ type: 'authStart' });
    const result = await signUpAuth(
      state.username,
      state.email,
      state.password,
    );
    if (!result.ok) {
      dispatch({ type: 'authError', message: AUTH_ERRORS[result.error] });
      return;
    }
    dispatch({ type: 'signedIn', session: result.value });
    await accountDraftItem.setValue(null);
  };

  const signOut = async () => {
    dispatch({ type: 'authStart' });
    await signOutAuth();
    dispatch({ type: 'signedOut' });
    await accountDraftItem.setValue(null);
  };

  return {
    ...state,
    authErrorRef,
    showForm: (form: AccountForm) => {
      dispatch({ type: 'showForm', form });
    },
    setUsername: (value: string) => {
      dispatch({ type: 'username', value });
    },
    setEmail: (value: string) => {
      dispatch({ type: 'email', value });
    },
    setPassword: (value: string) => {
      dispatch({ type: 'password', value });
    },
    setConfirmPassword: (value: string) => {
      dispatch({ type: 'confirmPassword', value });
    },
    signIn,
    signUp,
    signOut,
  };
}
