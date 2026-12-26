import { useState } from 'react';
import { REPORT_REASONS, type ReportReason } from '../../lib/types';

const REASON_LABELS: Record<ReportReason, string> = {
  wrong: 'Wrong translation',
  machine: 'Machine translation',
  offensive: 'Offensive',
  spam: 'Spam',
  other: 'Other',
};

export function ReportForm({
  onSend,
  onCancel,
}: {
  onSend: (reason: ReportReason, note: string) => void;
  onCancel: () => void;
}) {
  const [reason, setReason] = useState<ReportReason>('wrong');
  const [note, setNote] = useState('');
  const noteRequired = reason === 'other';
  const canSend = !noteRequired || note.trim().length > 0;

  return (
    <form
      className="pixiv-lingo-report-form"
      onSubmit={(event) => {
        event.preventDefault();
        if (!canSend) {
          return;
        }
        onSend(reason, note);
      }}
    >
      <label className="pixiv-lingo-field">
        Reason
        <select
          aria-label="Reason"
          value={reason}
          onChange={(event) => {
            const next = REPORT_REASONS.find(
              (entry) => entry === event.target.value,
            );
            if (next) {
              setReason(next);
            }
          }}
        >
          {REPORT_REASONS.map((entry) => (
            <option key={entry} value={entry}>
              {REASON_LABELS[entry]}
            </option>
          ))}
        </select>
      </label>
      <label className="pixiv-lingo-field">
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
      <div className="pixiv-lingo-submit-actions">
        <button
          type="submit"
          className="pl-button pl-button-primary"
          disabled={!canSend}
        >
          Send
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
