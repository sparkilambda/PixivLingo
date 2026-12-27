import { useEffect, useRef, useState } from 'react';
import {
  isLanguageCode,
  languageLabel,
  orderedPickerLanguages,
  type LanguageCode,
} from '../../lib/languages';
import { bindOverlayKeyboardIsolation } from './keyboard';

export type RequestFormProps = {
  defaultLanguage: LanguageCode;
  preferredLanguages: readonly LanguageCode[];
  mine: LanguageCode | null;
  error?: string | null;
  submitting?: boolean;
  onSubmit: (language: LanguageCode | null) => void;
  onCancel: () => void;
};

export function RequestForm({
  defaultLanguage,
  preferredLanguages,
  mine,
  error = null,
  submitting = false,
  onSubmit,
  onCancel,
}: RequestFormProps) {
  const [language, setLanguage] = useState<LanguageCode>(defaultLanguage);
  const formRef = useRef<HTMLFormElement>(null);
  const changing = mine !== null;
  const unchanged = changing && language === mine;

  useEffect(() => {
    const form = formRef.current;
    if (!form) {
      return;
    }
    form.querySelector('select')?.focus();
    return bindOverlayKeyboardIsolation(form);
  }, []);

  return (
    <form
      ref={formRef}
      className="pixiv-lingo-request-form pl-surface"
      aria-label="Request translation"
      onSubmit={(event) => {
        event.preventDefault();
        if (unchanged) {
          return;
        }
        onSubmit(language);
      }}
    >
      <label className="pixiv-lingo-field">
        Language
        <select
          aria-label="Language"
          value={language}
          onChange={(event) => {
            if (isLanguageCode(event.target.value)) {
              setLanguage(event.target.value);
            }
          }}
        >
          {orderedPickerLanguages(preferredLanguages).map((code) => (
            <option key={code} value={code}>
              {languageLabel(code)}
            </option>
          ))}
        </select>
      </label>
      {error ? (
        <p className="pixiv-lingo-unavailable" aria-live="polite">
          {error}
        </p>
      ) : null}
      <div className="pixiv-lingo-submit-actions">
        <button
          type="submit"
          className="pl-button pl-button-primary"
          disabled={submitting || unchanged}
        >
          {changing ? 'Change request' : 'Request'}
        </button>
        {changing ? (
          <button
            type="button"
            className="pl-button pl-button-secondary"
            disabled={submitting}
            onClick={() => {
              onSubmit(null);
            }}
          >
            Remove request
          </button>
        ) : null}
        <button
          type="button"
          className="pl-button pl-button-secondary"
          onClick={onCancel}
        >
          Cancel
        </button>
      </div>
    </form>
  );
}
