import { useEffect, useRef, useState } from 'react';
import type { Rect } from '../geometry';
import { bindOverlayKeyboardIsolation } from './keyboard';
import { PanelShell } from './PanelShell';

export type RegionEditorFormProps = {
  box: Rect;
  mode: 'new' | 'edit' | 'suggest';
  initialOriginal?: string;
  changed?: boolean;
  hidden?: boolean;
  error?: string | null;
  submitting?: boolean;
  onSubmit: (original: string, note?: string) => void;
  onCancel: () => void;
};

export function RegionEditorForm({
  box,
  mode,
  initialOriginal = '',
  changed = true,
  hidden = false,
  error = null,
  submitting = false,
  onSubmit,
  onCancel,
}: RegionEditorFormProps) {
  const [original, setOriginal] = useState(initialOriginal);
  const [note, setNote] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const fieldRef = useRef<HTMLTextAreaElement>(null);
  const wasHidden = useRef(hidden);
  const trimmed = original.trim();
  const canSave =
    mode === 'new' ||
    (trimmed.length > 0 && (trimmed !== initialOriginal.trim() || changed));
  const title =
    mode === 'new'
      ? 'Add region'
      : mode === 'suggest'
        ? 'Suggest an edit'
        : 'Edit region';
  const heading =
    mode === 'new'
      ? 'New region'
      : mode === 'suggest'
        ? 'Suggest an edit'
        : 'Edit region';
  const submitLabel =
    mode === 'new' ? 'Submit' : mode === 'suggest' ? 'Send suggestion' : 'Save';
  const shownError = localError ?? error;

  useEffect(() => {
    const form = formRef.current;
    if (!form) {
      return;
    }
    return bindOverlayKeyboardIsolation(form);
  }, []);

  useEffect(() => {
    if (wasHidden.current && !hidden) {
      fieldRef.current?.focus();
    }
    wasHidden.current = hidden;
  }, [hidden]);

  return (
    <div hidden={hidden} className="popyomi-editor-form">
      <PanelShell
        as="form"
        ref={formRef}
        box={box}
        width={280}
        label={title}
        className="popyomi-submit"
        onSubmit={(event) => {
          event.preventDefault();
          if (trimmed.length === 0) {
            setLocalError('Enter the original text.');
            return;
          }
          if (mode !== 'new' && !canSave) {
            return;
          }
          setLocalError(null);
          onSubmit(trimmed, mode === 'suggest' ? note : undefined);
        }}
      >
        <div className="popyomi-panel-header">
          <p>{heading}</p>
          <button
            type="button"
            className="popyomi-button popyomi-button-ghost popyomi-button-icon"
            aria-label="Close"
            onClick={onCancel}
          >
            ×
          </button>
        </div>
        <label className="popyomi-field">
          Original text
          <textarea
            ref={fieldRef}
            aria-label="Original text"
            rows={3}
            value={original}
            onChange={(event) => {
              setOriginal(event.target.value);
            }}
          />
        </label>
        {mode === 'suggest' ? (
          <label className="popyomi-field">
            Note
            <textarea
              aria-label="Note"
              rows={2}
              value={note}
              onChange={(event) => {
                setNote(event.target.value);
              }}
            />
          </label>
        ) : null}
        {shownError ? (
          <p className="popyomi-unavailable" aria-live="polite">
            {shownError}
          </p>
        ) : null}
        <div className="popyomi-submit-actions">
          <button
            type="submit"
            className="popyomi-button popyomi-button-primary"
            disabled={submitting || (mode !== 'new' && !canSave)}
          >
            {submitLabel}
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
    </div>
  );
}
