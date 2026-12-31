import { useEffect, useRef, useState } from 'react';
import {
  isLanguageCode,
  languageLabel,
  orderedPickerLanguages,
  type LanguageCode,
} from '../../lib/languages';
import type { Rect } from '../geometry';
import { bindOverlayKeyboardIsolation } from './keyboard';
import { PanelShell } from './PanelShell';

export type SubmitFormKind = 'region' | 'translation';

export type SubmitFormValues = {
  original: string;
  language: LanguageCode;
  text: string;
};

export type SubmitFormProps = {
  kind: SubmitFormKind;
  box: Rect;
  defaultLanguage: LanguageCode;
  preferredLanguages?: readonly LanguageCode[];
  error?: string | null;
  submitting?: boolean;
  onSubmit: (values: SubmitFormValues) => void;
  onCancel: () => void;
};

export function SubmitForm({
  kind,
  box,
  defaultLanguage,
  preferredLanguages = [defaultLanguage],
  error = null,
  submitting = false,
  onSubmit,
  onCancel,
}: SubmitFormProps) {
  const [original, setOriginal] = useState('');
  const [language, setLanguage] = useState<LanguageCode>(defaultLanguage);
  const [text, setText] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);
  const formRef = useRef<HTMLFormElement>(null);

  const shownError = localError ?? error;

  useEffect(() => {
    const form = formRef.current;
    if (!form) {
      return;
    }
    return bindOverlayKeyboardIsolation(form);
  }, []);

  return (
    <PanelShell
      as="form"
      ref={formRef}
      box={box}
      width={280}
      label={kind === 'region' ? 'Add region' : 'Add translation'}
      className="popyomi-submit"
      onSubmit={(event) => {
        event.preventDefault();
        const trimmedOriginal = original.trim();
        const trimmedText = text.trim();
        if (kind === 'region' && trimmedOriginal.length === 0) {
          setLocalError('Enter the original text.');
          return;
        }
        if (kind === 'translation' && trimmedText.length === 0) {
          setLocalError('Enter a translation.');
          return;
        }
        setLocalError(null);
        onSubmit({
          original: trimmedOriginal,
          language,
          text: trimmedText,
        });
      }}
    >
      <div className="popyomi-panel-header">
        <p>{kind === 'region' ? 'New region' : 'Add translation'}</p>
        <button
          type="button"
          className="popyomi-button popyomi-button-ghost popyomi-button-icon"
          aria-label="Close"
          onClick={onCancel}
        >
          ×
        </button>
      </div>
      {kind === 'region' ? (
        <label className="popyomi-field">
          Original text
          <textarea
            aria-label="Original text"
            rows={3}
            value={original}
            onChange={(event) => {
              setOriginal(event.target.value);
            }}
          />
        </label>
      ) : (
        <>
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
          <label className="popyomi-field">
            Translation
            <textarea
              aria-label="Translation"
              rows={3}
              value={text}
              onChange={(event) => {
                setText(event.target.value);
              }}
            />
          </label>
        </>
      )}
      {shownError ? (
        <p className="popyomi-unavailable" aria-live="polite">
          {shownError}
        </p>
      ) : null}
      <div className="popyomi-submit-actions">
        <button
          type="submit"
          className="popyomi-button popyomi-button-primary"
          disabled={submitting}
        >
          Submit
        </button>
        <button
          type="button"
          className="popyomi-button popyomi-button-secondary"
          onClick={onCancel}
        >
          Cancel
        </button>
      </div>
    </PanelShell>
  );
}
