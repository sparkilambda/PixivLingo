import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { AuthErrorCode } from '../../lib/auth';
import type { LanguageCode } from '../../lib/languages';
import {
  requestAuthSession,
  signInAuth,
  signOutAuth,
  signUpAuth,
} from '../../lib/messages';
import {
  accountDraftItem,
  getAccountDraft,
  getLanguages,
  getMode,
  getSession,
  languagesItem,
  modeItem,
  type AccountForm,
  type Mode,
  type Session,
} from '../../lib/storage';
import { AccountSection } from './AccountSection';
import { LanguagesSection } from './LanguagesSection';
import { ModeSection } from './ModeSection';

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

export default function App() {
  const [mode, setMode] = useState<Mode | null>(null);
  const [languages, setLanguages] = useState<LanguageCode[] | null>(null);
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
      getSession(),
      getAccountDraft(),
    ]).then(([storedMode, storedLanguages, storedSession, draft]) => {
      if (cancelled) {
        return;
      }
      setMode(storedMode);
      setLanguages(storedLanguages);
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
    });

    return () => {
      cancelled = true;
    };
  }, []);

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

  if (mode === null || languages === null || session === undefined) {
    return (
      <main className="w-80 max-w-full overflow-x-hidden bg-pl-surface p-4 text-pl-text">
        <h1 className="text-lg font-semibold">PixivLingo</h1>
      </main>
    );
  }

  const persistLanguages = (next: LanguageCode[]) => {
    setLanguages(next);
    void languagesItem.setValue(next);
  };

  const showAccountForm = (next: AccountForm) => {
    setAccountForm(next);
    setAuthError(null);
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
    <main className="w-80 max-w-full overflow-x-hidden bg-pl-surface p-4 text-pl-text">
      <h1 className="text-lg font-semibold">PixivLingo</h1>
      <ModeSection
        mode={mode}
        onChange={(next) => {
          setMode(next);
          void modeItem.setValue(next);
        }}
      />
      <LanguagesSection languages={languages} onChange={persistLanguages} />
      <AccountSection
        session={session}
        accountForm={accountForm}
        username={username}
        email={email}
        password={password}
        confirmPassword={confirmPassword}
        authError={authError}
        authBusy={authBusy}
        authErrorRef={authErrorRef}
        onShowForm={showAccountForm}
        onUsername={(value) => {
          setUsername(value.toLowerCase());
        }}
        onEmail={setEmail}
        onPassword={setPassword}
        onConfirmPassword={setConfirmPassword}
        onSignIn={() => {
          void signIn();
        }}
        onSignUp={() => {
          void signUp();
        }}
        onSignOut={() => {
          void signOut();
        }}
      />
    </main>
  );
}
