import { useEffect, useState } from 'react';
import {
  LANGUAGES,
  MODES,
  debugOverlayItem,
  getDebugOverlay,
  getLanguages,
  getMode,
  languagesItem,
  modeItem,
  type LanguageCode,
  type Mode,
} from '../../lib/storage';

const MODE_LABELS: Record<Mode, string> = {
  translation: 'Translation',
  study: 'Study',
  disabled: 'Disabled',
};

function languageLabel(code: LanguageCode): string {
  return LANGUAGES.find((language) => language.code === code)?.label ?? code;
}

export default function App() {
  const [mode, setMode] = useState<Mode | null>(null);
  const [languages, setLanguages] = useState<LanguageCode[] | null>(null);
  const [debugOverlay, setDebugOverlay] = useState<boolean | null>(null);

  useEffect(() => {
    let cancelled = false;

    void Promise.all([getMode(), getLanguages(), getDebugOverlay()]).then(
      ([storedMode, storedLanguages, storedDebug]) => {
        if (cancelled) {
          return;
        }
        setMode(storedMode);
        setLanguages(storedLanguages);
        setDebugOverlay(storedDebug);
      },
    );

    return () => {
      cancelled = true;
    };
  }, []);

  if (mode === null || languages === null || debugOverlay === null) {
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

  const toggleLanguage = (code: LanguageCode, checked: boolean) => {
    if (checked) {
      if (languages.includes(code)) {
        return;
      }
      persistLanguages([...languages, code]);
      return;
    }

    if (languages.length === 1) {
      return;
    }

    persistLanguages(languages.filter((language) => language !== code));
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
          {languages.map((code, index) => {
            const label = languageLabel(code);
            return (
              <li
                key={code}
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
