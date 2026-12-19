import { useEffect, useState } from 'react';
import {
  LANGUAGES,
  MODES,
  debugOverlayItem,
  getDebugOverlay,
  getLanguage,
  getMode,
  languageItem,
  modeItem,
  type LanguageCode,
  type Mode,
} from '../../lib/storage';

const MODE_LABELS: Record<Mode, string> = {
  translation: 'Translation',
  study: 'Study',
  disabled: 'Disabled',
};

export default function App() {
  const [mode, setMode] = useState<Mode | null>(null);
  const [language, setLanguage] = useState<LanguageCode | null>(null);
  const [debugOverlay, setDebugOverlay] = useState<boolean | null>(null);

  useEffect(() => {
    let cancelled = false;

    void Promise.all([getMode(), getLanguage(), getDebugOverlay()]).then(
      ([storedMode, storedLanguage, storedDebug]) => {
        if (cancelled) {
          return;
        }
        setMode(storedMode);
        setLanguage(storedLanguage);
        setDebugOverlay(storedDebug);
      },
    );

    return () => {
      cancelled = true;
    };
  }, []);

  if (mode === null || language === null || debugOverlay === null) {
    return (
      <main className="w-72 bg-white p-4 text-slate-900">
        <h1 className="text-lg font-semibold">PixivLingo</h1>
      </main>
    );
  }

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
      <label className="mt-4 block text-sm font-medium">
        Preferred language
        <select
          className="mt-1 w-full rounded border border-slate-300 bg-white px-2 py-1 text-sm font-normal"
          value={language}
          onChange={(event) => {
            const next = event.target.value as LanguageCode;
            setLanguage(next);
            void languageItem.setValue(next);
          }}
        >
          {LANGUAGES.map((option) => (
            <option key={option.code} value={option.code}>
              {option.label}
            </option>
          ))}
        </select>
      </label>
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
