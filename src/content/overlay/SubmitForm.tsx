import { useEffect, useRef, useState } from 'react';
import {
  languageLabel,
  orderedPickerLanguages,
  type LanguageCode,
} from '../../lib/languages';
import type { Rect } from '../geometry';
import { bindOverlayKeyboardIsolation } from './keyboard';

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

  const width = 280;
  const left = Math.max(
    8,
    Math.min(box.x, (globalThis.innerWidth || width) - width - 8),
  );
  const top = Math.max(8, box.y + box.height);
  const shownError = localError ?? error;

  useEffect(() => {
    const form = formRef.current;
    if (!form) {
      return;
    }
    return bindOverlayKeyboardIsolation(form);
  }, []);

  return (
    <form
      ref={formRef}
      className="pixiv-lingo-panel pixiv-lingo-submit pl-surface"
      aria-label={kind === 'region' ? 'Add region' : 'Add translation'}
      style={{ left, top, width }}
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
      <div className="pixiv-lingo-panel-header">
        <p>{kind === 'region' ? 'New region' : 'Add translation'}</p>
        <button
          type="button"
          className="pl-button pl-button-ghost pl-button-icon"
          aria-label="Close"
          onClick={onCancel}
        >
          ×
        </button>
      </div>
      {kind === 'region' ? (
        <label className="pixiv-lingo-field">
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
          <label className="pixiv-lingo-field">
            Language
            <select
              aria-label="Language"
              value={language}
              onChange={(event) => {
                setLanguage(event.target.value as LanguageCode);
              }}
            >
              {orderedPickerLanguages(preferredLanguages).map((code) => (
                <option key={code} value={code}>
                  {languageLabel(code)}
                </option>
              ))}
            </select>
          </label>
          <label className="pixiv-lingo-field">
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
        <p className="pixiv-lingo-unavailable">{shownError}</p>
      ) : null}
      <div className="pixiv-lingo-submit-actions">
        <button
          type="submit"
          className="pl-button pl-button-primary"
          disabled={submitting}
        >
          Submit
        </button>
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
