import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { hasApi } from '../../lib/api';
import type { AuthErrorCode } from '../../lib/auth';
import {
  requestAuthSession,
  signInAuth,
  signOutAuth,
  signUpAuth,
} from '../../lib/messages';
import {
  LANGUAGES,
  MODES,
  PROVIDER_SOURCES,
  accountDraftItem,
  debugOverlayItem,
  getAccountDraft,
  getDebugOverlay,
  getLanguages,
  getMode,
  getProviderSource,
  getSession,
  languagesItem,
  modeItem,
  providerSourceItem,
  type AccountForm,
  type LanguageCode,
  type Mode,
  type ProviderSource,
  type Session,
} from '../../lib/storage';

const MODE_LABELS: Record<Mode, string> = {
  translation: 'Translation',
  study: 'Study',
  disabled: 'Disabled',
};

const PROVIDER_LABELS: Record<ProviderSource, string> = {
  mock: 'Mock',
  remote: 'Remote',
};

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

function languageLabel(code: LanguageCode): string {
  return LANGUAGES.find((language) => language.code === code)?.label ?? code;
}

export default function App() {
  const apiConfigured = hasApi();
  const [mode, setMode] = useState<Mode | null>(null);
  const [languages, setLanguages] = useState<LanguageCode[] | null>(null);
  const [debugOverlay, setDebugOverlay] = useState<boolean | null>(null);
  const [providerSource, setProviderSource] = useState<ProviderSource | null>(
    null,
  );
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [accountForm, setAccountForm] = useState<AccountForm>('sign-in');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authBusy, setAuthBusy] = useState(false);
  const [accountReady, setAccountReady] = useState(false);
  const authErrorRef = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    let cancelled = false;

    const restoreDraft = (
      draft: Awaited<ReturnType<typeof getAccountDraft>>,
    ) => {
      if (!draft) {
        return;
      }
      setAccountForm(draft.form);
      setUsername(draft.username);
      setEmail(draft.email);
      setPassword(draft.password);
      setConfirmPassword(draft.confirmPassword);
    };

    void Promise.all([
      getMode(),
      getLanguages(),
      getDebugOverlay(),
      getProviderSource(),
      getSession(),
      getAccountDraft(),
    ]).then(
      ([
        storedMode,
        storedLanguages,
        storedDebug,
        storedSource,
        storedSession,
        draft,
      ]) => {
        if (cancelled) {
          return;
        }
        setMode(storedMode);
        setLanguages(storedLanguages);
        setDebugOverlay(storedDebug);
        setProviderSource(
          storedSource === 'remote' && !apiConfigured ? 'mock' : storedSource,
        );
        setSession(storedSession);
        if (!storedSession) {
          restoreDraft(draft);
        }
        setAccountReady(true);

        void requestAuthSession().then((freshSession) => {
          if (cancelled) {
            return;
          }
          setSession(freshSession);
          if (!freshSession) {
            restoreDraft(draft);
          }
        });
      },
    );

    return () => {
      cancelled = true;
    };
  }, [apiConfigured]);

  useEffect(() => {
    if (!accountReady || session) {
      return;
    }

    const empty =
      username.length === 0 &&
      email.length === 0 &&
      password.length === 0 &&
      confirmPassword.length === 0;
    void accountDraftItem.setValue(
      empty
        ? null
        : { form: accountForm, username, email, password, confirmPassword },
    );
  }, [
    accountReady,
    session,
    accountForm,
    username,
    email,
    password,
    confirmPassword,
  ]);

  useLayoutEffect(() => {
    if (!authError) {
      return;
    }
    authErrorRef.current?.scrollIntoView({ block: 'nearest' });
  }, [authError]);

  if (
    mode === null ||
    languages === null ||
    debugOverlay === null ||
    providerSource === null ||
    session === undefined
  ) {
    return (
      <main className="w-72 bg-white p-4 text-slate-900">
        <h1 className="text-lg font-semibold">PixivLingo</h1>
      </main>
    );
  }

  const persistLanguages = (next: LanguageCode[]) => {
    setLanguages(next);
    void languagesItem.setValue(next);
  };

  const toggleLanguage = (codeValue: LanguageCode, checked: boolean) => {
    if (checked) {
      if (languages.includes(codeValue)) {
        return;
      }
      persistLanguages([...languages, codeValue]);
      return;
    }

    if (languages.length === 1) {
      return;
    }

    persistLanguages(languages.filter((language) => language !== codeValue));
  };

  const moveLanguage = (index: number, offset: number) => {
    const target = index + offset;
    if (target < 0 || target >= languages.length) {
      return;
    }

    const next = [...languages];
    const current = next[index];
    const swapped = next[target];
    if (current === undefined || swapped === undefined) {
      return;
    }
    next[index] = swapped;
    next[target] = current;
    persistLanguages(next);
  };

  const showAccountForm = (next: AccountForm) => {
    setAccountForm(next);
    setAuthError(null);
  };

  const setUsernameInput = (value: string) => {
    setUsername(value.toLowerCase());
  };

  const signIn = async () => {
    setAuthBusy(true);
    setAuthError(null);
    const result = await signInAuth(username, password);
    if (!result.ok) {
      setAuthBusy(false);
      setAuthError(AUTH_ERRORS[result.error]);
      return;
    }
    setSession(result.value);
    setPassword('');
    await accountDraftItem.setValue(null);
    setAuthBusy(false);
  };

  const signUp = async () => {
    setAuthError(null);
    if (password !== confirmPassword) {
      setAuthError('Those passwords do not match.');
      return;
    }
    setAuthBusy(true);
    const result = await signUpAuth(username, email, password);
    if (!result.ok) {
      setAuthBusy(false);
      setAuthError(AUTH_ERRORS[result.error]);
      return;
    }
    setSession(result.value);
    setPassword('');
    setConfirmPassword('');
    await accountDraftItem.setValue(null);
    setAuthBusy(false);
  };

  const signOut = async () => {
    setAuthBusy(true);
    setAuthError(null);
    await signOutAuth();
    setSession(null);
    setUsername('');
    setEmail('');
    setPassword('');
    setConfirmPassword('');
    setAccountForm('sign-in');
    await accountDraftItem.setValue(null);
    setAuthBusy(false);
  };

  return (
    <main className="w-72 bg-white p-4 text-slate-900">
      <h1 className="text-lg font-semibold">PixivLingo</h1>
      <fieldset className="mt-4">
        <legend className="text-sm font-medium">Mode</legend>
        <div className="mt-2 flex flex-col gap-1">
          {MODES.map((value) => (
            <label key={value} className="flex items-center gap-2 text-sm">
              <input
                type="radio"
                name="mode"
                value={value}
                checked={mode === value}
                onChange={() => {
                  setMode(value);
                  void modeItem.setValue(value);
                }}
              />
              {MODE_LABELS[value]}
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset className="mt-4">
        <legend className="text-sm font-medium">Languages</legend>
        <div className="mt-2 flex flex-col gap-1">
          {LANGUAGES.map((option) => {
            const checked = languages.includes(option.code);
            const lastSelected = checked && languages.length === 1;
            return (
              <label
                key={option.code}
                className="flex items-center gap-2 text-sm"
              >
                <input
                  type="checkbox"
                  checked={checked}
                  disabled={lastSelected}
                  onChange={(event) => {
                    toggleLanguage(option.code, event.target.checked);
                  }}
                />
                {option.label}
              </label>
            );
          })}
        </div>
        <ol className="mt-3 flex flex-col gap-1">
          {languages.map((codeValue, index) => {
            const label = languageLabel(codeValue);
            return (
              <li
                key={codeValue}
                className="flex items-center justify-between gap-2 text-sm"
              >
                <span>
                  {index + 1}. {label}
                </span>
                <span className="flex gap-1">
                  <button
                    type="button"
                    className="rounded border border-slate-300 px-2 py-0.5 text-xs disabled:opacity-40"
                    aria-label={`Move ${label} up`}
                    disabled={index === 0}
                    onClick={() => {
                      moveLanguage(index, -1);
                    }}
                  >
                    Up
                  </button>
                  <button
                    type="button"
                    className="rounded border border-slate-300 px-2 py-0.5 text-xs disabled:opacity-40"
                    aria-label={`Move ${label} down`}
                    disabled={index === languages.length - 1}
                    onClick={() => {
                      moveLanguage(index, 1);
                    }}
                  >
                    Down
                  </button>
                </span>
              </li>
            );
          })}
        </ol>
      </fieldset>
      <fieldset className="mt-4">
        <legend className="text-sm font-medium">Data source</legend>
        <div className="mt-2 flex flex-col gap-1">
          {PROVIDER_SOURCES.map((value) => {
            const remoteBlocked = value === 'remote' && !apiConfigured;
            return (
              <label key={value} className="flex items-center gap-2 text-sm">
                <input
                  type="radio"
                  name="providerSource"
                  value={value}
                  checked={providerSource === value}
                  disabled={remoteBlocked}
                  onChange={() => {
                    setProviderSource(value);
                    void providerSourceItem.setValue(value);
                  }}
                />
                {PROVIDER_LABELS[value]}
              </label>
            );
          })}
        </div>
        {!apiConfigured ? (
          <p className="mt-2 text-xs text-slate-600">
            Remote needs WXT_API_BASE_URL in this build.
          </p>
        ) : null}
      </fieldset>
      <fieldset className="mt-4">
        <legend className="text-sm font-medium">Account</legend>
        {session ? (
          <div className="mt-2 flex flex-col gap-2 text-sm">
            <p>Signed in as {session.username}</p>
            <button
              type="button"
              className="rounded border border-slate-300 px-2 py-1 text-sm disabled:opacity-40"
              disabled={authBusy}
              onClick={() => {
                void signOut();
              }}
            >
              Sign out
            </button>
          </div>
        ) : accountForm === 'sign-in' ? (
          <form
            className="mt-2 flex flex-col gap-2 text-sm"
            onSubmit={(event) => {
              event.preventDefault();
              void signIn();
            }}
          >
            <label className="flex flex-col gap-1">
              Username
              <input
                type="text"
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                className="rounded border border-slate-300 px-2 py-1 lowercase"
                value={username}
                onChange={(event) => {
                  setUsernameInput(event.target.value);
                }}
              />
            </label>
            <label className="flex flex-col gap-1">
              Password
              <input
                type="password"
                autoComplete="current-password"
                className="rounded border border-slate-300 px-2 py-1"
                value={password}
                onChange={(event) => {
                  setPassword(event.target.value);
                }}
              />
            </label>
            <button
              type="submit"
              className="rounded border border-slate-300 px-2 py-1 text-sm disabled:opacity-40"
              disabled={
                authBusy ||
                username.trim().length === 0 ||
                password.length === 0
              }
            >
              Sign in
            </button>
            <button
              type="button"
              className="rounded border border-slate-300 px-2 py-1 text-sm disabled:opacity-40"
              disabled={authBusy}
              onClick={() => {
                showAccountForm('sign-up');
              }}
            >
              Create account
            </button>
            <p className="text-xs text-slate-600">
              A forgotten password is reset by the operator.
            </p>
          </form>
        ) : (
          <form
            className="mt-2 flex flex-col gap-2 text-sm"
            onSubmit={(event) => {
              event.preventDefault();
              void signUp();
            }}
          >
            <label className="flex flex-col gap-1">
              Username
              <input
                type="text"
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                className="rounded border border-slate-300 px-2 py-1 lowercase"
                value={username}
                onChange={(event) => {
                  setUsernameInput(event.target.value);
                }}
              />
            </label>
            <label className="flex flex-col gap-1">
              Email
              <input
                type="email"
                autoComplete="email"
                className="rounded border border-slate-300 px-2 py-1"
                value={email}
                onChange={(event) => {
                  setEmail(event.target.value);
                }}
              />
            </label>
            <label className="flex flex-col gap-1">
              Password
              <input
                type="password"
                autoComplete="new-password"
                className="rounded border border-slate-300 px-2 py-1"
                value={password}
                onChange={(event) => {
                  setPassword(event.target.value);
                }}
              />
            </label>
            <label className="flex flex-col gap-1">
              Confirm password
              <input
                type="password"
                autoComplete="new-password"
                className="rounded border border-slate-300 px-2 py-1"
                value={confirmPassword}
                onChange={(event) => {
                  setConfirmPassword(event.target.value);
                }}
              />
            </label>
            <button
              type="submit"
              className="rounded border border-slate-300 px-2 py-1 text-sm disabled:opacity-40"
              disabled={
                authBusy ||
                username.trim().length === 0 ||
                email.trim().length === 0 ||
                password.length === 0 ||
                confirmPassword.length === 0
              }
            >
              Create account
            </button>
            <button
              type="button"
              className="rounded border border-slate-300 px-2 py-1 text-sm disabled:opacity-40"
              disabled={authBusy}
              onClick={() => {
                showAccountForm('sign-in');
              }}
            >
              Sign in
            </button>
          </form>
        )}
        {authError ? (
          <p ref={authErrorRef} className="mt-2 text-xs text-red-700">
            {authError}
          </p>
        ) : null}
      </fieldset>
      <label className="mt-4 flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={debugOverlay}
          onChange={(event) => {
            const next = event.target.checked;
            setDebugOverlay(next);
            void debugOverlayItem.setValue(next);
          }}
        />
        Debug overlay
      </label>
    </main>
  );
}
