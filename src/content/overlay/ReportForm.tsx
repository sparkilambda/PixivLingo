import { useState } from 'react';
import { REPORT_REASONS, type ReportReason } from '../../lib/types';

const REASON_LABELS: Record<ReportReason, string> = {
  wrong: 'Wrong translation',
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
      className="popyomi-report-form"
      onSubmit={(event) => {
        event.preventDefault();
        if (!canSend) {
          return;
        }
        onSend(reason, note);
      }}
    >
      <label className="popyomi-field">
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
      <div className="popyomi-submit-actions">
        <button
          type="submit"
          className="popyomi-button popyomi-button-primary"
          disabled={!canSend}
        >
          Send
        </button>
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
