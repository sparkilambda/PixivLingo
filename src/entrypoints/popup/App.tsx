import { useEffect, useState } from 'react';
import { hasApi } from '../../lib/api';
import type { AuthErrorCode } from '../../lib/auth';
import {
  requestAuthCode,
  requestAuthSession,
  signOutAuth,
  verifyAuthCode,
} from '../../lib/messages';
import {
  LANGUAGES,
  MODES,
  PROVIDER_SOURCES,
  debugOverlayItem,
  getDebugOverlay,
  getLanguages,
  getMode,
  getPendingSignIn,
  getProviderSource,
  languagesItem,
  modeItem,
  pendingSignInItem,
  providerSourceItem,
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
  invalid_email: 'Enter a valid email address.',
  invalid_code: 'That code is wrong or expired.',
  throttled: 'Wait a minute before requesting another code.',
  mail_unavailable: 'Sign-in mail is not configured on this server.',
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
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [codeSent, setCodeSent] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authBusy, setAuthBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;

    void Promise.all([
      getMode(),
      getLanguages(),
      getDebugOverlay(),
      getProviderSource(),
      requestAuthSession(),
      getPendingSignIn(),
    ]).then(
      ([
        storedMode,
        storedLanguages,
        storedDebug,
        storedSource,
        storedSession,
        pendingSignIn,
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
        if (!storedSession && pendingSignIn) {
          setEmail(pendingSignIn.email);
          setCodeSent(true);
        }
      },
    );

    return () => {
      cancelled = true;
    };
  }, [apiConfigured]);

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

  const sendCode = async () => {
    setAuthBusy(true);
    setAuthError(null);
    const result = await requestAuthCode(email);
    if (!result.ok) {
      setAuthBusy(false);
      setAuthError(AUTH_ERRORS[result.error]);
      return;
    }
    const pendingEmail = email.trim();
    await pendingSignInItem.setValue({ email: pendingEmail });
    setEmail(pendingEmail);
    setCodeSent(true);
    setAuthBusy(false);
  };

  const signIn = async () => {
    setAuthBusy(true);
    setAuthError(null);
    const result = await verifyAuthCode(email, code);
    if (!result.ok) {
      setAuthBusy(false);
      setAuthError(AUTH_ERRORS[result.error]);
      return;
    }
    await pendingSignInItem.setValue(null);
    setSession(result.value);
    setCode('');
    setCodeSent(false);
    setAuthBusy(false);
  };

  const signOut = async () => {
    setAuthBusy(true);
    setAuthError(null);
    await signOutAuth();
    setSession(null);
    setEmail('');
    setCode('');
    setCodeSent(false);
    await pendingSignInItem.setValue(null);
    setAuthBusy(false);
  };

  const resetPendingEmail = async () => {
    setCode('');
    setCodeSent(false);
    setAuthError(null);
    await pendingSignInItem.setValue(null);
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
            <p>Signed in as {session.email}</p>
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
        ) : (
          <div className="mt-2 flex flex-col gap-2 text-sm">
            <label className="flex flex-col gap-1">
              Email
              <input
                type="email"
                className="rounded border border-slate-300 px-2 py-1"
                value={email}
                onChange={(event) => {
                  setEmail(event.target.value);
                }}
              />
            </label>
            <button
              type="button"
              className="rounded border border-slate-300 px-2 py-1 text-sm disabled:opacity-40"
              disabled={authBusy || email.trim().length === 0}
              onClick={() => {
                void sendCode();
              }}
            >
              Send code
            </button>
            {codeSent ? (
              <>
                <p className="text-xs text-slate-600">
                  Local sign-in prints the six-digit code in the terminal
                  running `pnpm api:dev`. This build does not send email.
                </p>
                <label className="flex flex-col gap-1">
                  Code
                  <input
                    type="text"
                    inputMode="numeric"
                    className="rounded border border-slate-300 px-2 py-1"
                    value={code}
                    onChange={(event) => {
                      setCode(event.target.value);
                    }}
                  />
                </label>
                <button
                  type="button"
                  className="rounded border border-slate-300 px-2 py-1 text-sm disabled:opacity-40"
                  disabled={authBusy || code.trim().length === 0}
                  onClick={() => {
                    void signIn();
                  }}
                >
                  Sign in
                </button>
                <button
                  type="button"
                  className="rounded border border-slate-300 px-2 py-1 text-sm disabled:opacity-40"
                  disabled={authBusy}
                  onClick={() => {
                    void resetPendingEmail();
                  }}
                >
                  Use a different email
                </button>
              </>
            ) : null}
          </div>
        )}
        {authError ? (
          <p className="mt-2 text-xs text-red-700">{authError}</p>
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
