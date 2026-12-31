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
      className="popyomi-request-form popyomi-surface"
      aria-label="Request translation"
      onSubmit={(event) => {
        event.preventDefault();
        if (unchanged) {
          return;
        }
        onSubmit(language);
      }}
    >
      <label className="popyomi-field">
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
        <p className="popyomi-unavailable" aria-live="polite">
          {error}
        </p>
      ) : null}
      <div className="popyomi-submit-actions">
        <button
          type="submit"
          className="popyomi-button popyomi-button-primary"
          disabled={submitting || unchanged}
        >
          {changing ? 'Change request' : 'Request'}
        </button>
        {changing ? (
          <button
            type="button"
            className="popyomi-button popyomi-button-secondary"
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
          className="popyomi-button popyomi-button-secondary"
          onClick={onCancel}
        >
          Cancel
        </button>
      </div>
    </form>
  );
}
