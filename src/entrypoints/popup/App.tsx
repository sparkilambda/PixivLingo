import { useEffect, useState } from 'react';
import { browser } from 'wxt/browser';
import type { LanguageCode } from '../../lib/languages';
import {
  getLanguages,
  getMode,
  languagesItem,
  modeItem,
  type Mode,
} from '../../lib/storage';
import { AccountSection } from './AccountSection';
import { LanguagesSection } from './LanguagesSection';
import { ModeSection } from './ModeSection';
import { useAccount } from './useAccount';

export default function App() {
  const [mode, setMode] = useState<Mode | null>(null);
  const [languages, setLanguages] = useState<LanguageCode[] | null>(null);
  const account = useAccount();

  useEffect(() => {
    let cancelled = false;

    void Promise.all([getMode(), getLanguages()]).then(
      ([storedMode, storedLanguages]) => {
        if (cancelled) {
          return;
        }
        setMode(storedMode);
        setLanguages(storedLanguages);
      },
    );

    return () => {
      cancelled = true;
    };
  }, []);

  if (mode === null || languages === null || account.session === undefined) {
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
        session={account.session}
        accountForm={account.accountForm}
        username={account.username}
        email={account.email}
        password={account.password}
        confirmPassword={account.confirmPassword}
        authError={account.authError}
        authBusy={account.authBusy}
        authErrorRef={account.authErrorRef}
        onShowForm={account.showForm}
        onUsername={account.setUsername}
        onEmail={account.setEmail}
        onPassword={account.setPassword}
        onConfirmPassword={account.setConfirmPassword}
        onSignIn={() => {
          void account.signIn();
        }}
        onSignUp={() => {
          void account.signUp();
        }}
        onSignOut={() => {
          void account.signOut();
        }}
        onOpenProfile={() => {
          if (!account.session) {
            return;
          }
          void browser.tabs.create({
            url: `${browser.runtime.getURL('')}profile.html?user=${encodeURIComponent(account.session.userId)}`,
          });
        }}
      />
    </main>
  );
}
