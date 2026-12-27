import { useState } from 'react';
import { languageLabel } from '../../lib/languages';
import { sendResolveReport } from '../../lib/messages';
import type { Report, ReportAction, ReportErrorCode } from '../../lib/types';
import { artworkHref, formatWhen, profileHref, reasonLabel } from './format';
import { RegionPreview } from './RegionPreview';

function resolutionError(code: ReportErrorCode): string {
  if (code === 'unauthorized') {
    return 'Sign in from the PixivLingo popup to moderate.';
  }
  if (code === 'forbidden' || code === 'unsupported') {
    return 'You cannot do that.';
  }
  if (code === 'report_closed') {
    return 'This report is already closed.';
  }
  if (code === 'not_found') {
    return 'That item is no longer available.';
  }
  if (code === 'invalid') {
    return 'The report action is invalid.';
  }
  return 'Could not update this report. Try again.';
}

function ReportRow({
  report,
  onResolved,
}: {
  report: Report;
  onResolved: (reportId: string) => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const when = formatWhen(report.createdAt);
  const author =
    report.kind === 'translation'
      ? (report.candidate?.author ?? null)
      : report.region.author;
  const textChanged =
    report.suggestedText !== null &&
    report.suggestedText !== report.region.original;
  const boxChanged = report.suggestedBox !== null;

  const run = async (action: ReportAction) => {
    setBusy(true);
    setError(null);
    const response = await sendResolveReport(report.id, action);
    setBusy(false);
    if (!response.ok) {
      setError(resolutionError(response.error));
      return;
    }
    onResolved(report.id);
  };

  return (
    <li className="moderation-row">
      <div className="moderation-row-head">
        <span>
          {report.kind === 'translation' ? 'Translation' : 'Region edit'}
        </span>
        {report.reason ? (
          <span className="pl-chip">{reasonLabel(report.reason)}</span>
        ) : null}
        {when ? <span className="moderation-meta">{when}</span> : null}
      </div>
      {report.note ? <p className="moderation-note">{report.note}</p> : null}
      <p className="moderation-meta">
        Reporter:{' '}
        <a href={profileHref(report.reporter.id)}>{report.reporter.name}</a>
      </p>
      {report.kind === 'translation' && report.candidate ? (
        <div>
          <p className="moderation-text">{report.candidate.text}</p>
          <p className="moderation-meta">
            <span className="pl-chip">
              {languageLabel(report.candidate.language)}
            </span>
            {report.candidate.deleted ? ' Translation deleted.' : null}
          </p>
        </div>
      ) : null}
      {report.kind === 'region_edit' ? (
        <div>
          {textChanged ? (
            <div className="moderation-text-diff">
              <p className="moderation-text">{report.region.original}</p>
              <p className="moderation-text">{report.suggestedText}</p>
            </div>
          ) : (
            <p className="moderation-text">{report.region.original}</p>
          )}
        </div>
      ) : (
        <p className="moderation-text">{report.region.original}</p>
      )}
      <RegionPreview
        illustId={report.region.illustId}
        pageIndex={report.region.pageIndex}
        current={report.region.box}
        suggested={boxChanged ? report.suggestedBox : null}
      />
      {report.region.deleted ? (
        <p className="moderation-meta">Region deleted.</p>
      ) : null}
      <p className="moderation-links">
        <a href={artworkHref(report.region.illustId)}>
          Artwork {report.region.illustId}
        </a>
        {author ? <a href={profileHref(author.id)}>{author.name}</a> : null}
        <a href={profileHref(report.reporter.id)}>Reporter profile</a>
      </p>
      <div className="moderation-actions">
        <button
          type="button"
          className="pl-button"
          disabled={busy}
          onClick={() => {
            void run('dismiss');
          }}
        >
          Dismiss
        </button>
        <button
          type="button"
          className="pl-button"
          disabled={busy}
          onClick={() => {
            void run('resolve');
          }}
        >
          Mark as resolved
        </button>
        {report.kind === 'translation' ? (
          <button
            type="button"
            className="pl-button pl-button-danger"
            disabled={busy}
            onClick={() => {
              void run('delete_target');
            }}
          >
            Delete translation
          </button>
        ) : (
          <button
            type="button"
            className="pl-button pl-button-primary"
            disabled={busy}
            onClick={() => {
              void run('apply');
            }}
          >
            Apply edit
          </button>
        )}
      </div>
      {error ? (
        <p className="moderation-error" aria-live="polite">
          {error}
        </p>
      ) : null}
    </li>
  );
}

export function ReportsTab({
  reports,
  nextCursor,
  loadingMore,
  onLoadMore,
  onResolved,
}: {
  reports: Report[];
  nextCursor: string | null;
  loadingMore: boolean;
  onLoadMore: () => void;
  onResolved: (reportId: string) => void;
}) {
  if (reports.length === 0) {
    return <p className="moderation-meta">No open reports.</p>;
  }

  return (
    <div>
      <ul className="moderation-list">
        {reports.map((report) => (
          <ReportRow key={report.id} report={report} onResolved={onResolved} />
        ))}
      </ul>
      {nextCursor ? (
        <button
          type="button"
          className="pl-button"
          disabled={loadingMore}
          onClick={onLoadMore}
        >
          Load more
        </button>
      ) : null}
    </div>
  );
}
