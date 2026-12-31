import { useEffect, useState } from 'react';
import { browser } from 'wxt/browser';
import { PROVIDER_SOURCE, type ProviderSource } from '../../lib/build-flags';
import type { LanguageCode } from '../../lib/languages';
import { canModerate } from '../../lib/permissions';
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

function PopupHeader() {
  return (
    <div className="flex items-center gap-2">
      <img src="/icon/128.png" alt="" className="h-6 w-6" />
      <h1 className="text-lg font-semibold">Popyomi</h1>
    </div>
  );
}

export default function App({
  source = PROVIDER_SOURCE,
}: {
  source?: ProviderSource;
}) {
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
      <main className="w-80 max-w-full overflow-x-hidden bg-popyomi-surface p-4 text-popyomi-text">
        <PopupHeader />
      </main>
    );
  }

  const persistLanguages = (next: LanguageCode[]) => {
    setLanguages(next);
    void languagesItem.setValue(next);
  };

  return (
    <main className="w-80 max-w-full overflow-x-hidden bg-popyomi-surface p-4 text-popyomi-text">
      <PopupHeader />
      <ModeSection
        mode={mode}
        onChange={(next) => {
          setMode(next);
          void modeItem.setValue(next);
        }}
      />
      <LanguagesSection languages={languages} onChange={persistLanguages} />
      <p className="mt-4">
        <button
          type="button"
          className="popyomi-button popyomi-button-secondary"
          onClick={() => {
            void browser.tabs.create({
              url: `${browser.runtime.getURL('')}browse.html`,
            });
          }}
        >
          Browse
        </button>
      </p>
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
        showModeration={
          account.session !== null &&
          canModerate({
            userId: account.session.userId,
            role: account.session.role,
            source,
          })
        }
        onOpenModeration={() => {
          void browser.tabs.create({
            url: `${browser.runtime.getURL('')}moderation.html`,
          });
        }}
      />
    </main>
  );
}
