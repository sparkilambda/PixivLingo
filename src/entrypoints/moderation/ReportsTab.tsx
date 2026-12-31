import { useState, type ReactNode } from 'react';
import { languageLabel } from '../../lib/languages';
import { sendResolveReport } from '../../lib/messages';
import type { Report, ReportAction, ReportErrorCode } from '../../lib/types';
import { artworkHref, formatWhen, profileHref, reasonLabel } from './format';
import { RegionPreview } from './RegionPreview';

function resolutionError(code: ReportErrorCode): string {
  if (code === 'unauthorized') {
    return 'Sign in from the Popyomi popup to moderate.';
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

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="moderation-fact">
      <dt>{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}

function TextBlock({
  label,
  text,
  extra,
}: {
  label: string;
  text: string;
  extra?: ReactNode;
}) {
  return (
    <section className="moderation-block">
      <h3>{label}</h3>
      <p className="moderation-text">{text}</p>
      {extra}
    </section>
  );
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
  const title =
    report.kind === 'translation' ? 'Translation report' : 'Region edit';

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
      <header className="moderation-card-head">
        <h2>{title}</h2>
        {when ? <p className="moderation-meta">{when}</p> : null}
      </header>
      <dl className="moderation-facts">
        {report.reason ? (
          <Fact label="Reason">
            <span className="popyomi-chip">{reasonLabel(report.reason)}</span>
          </Fact>
        ) : null}
        <Fact label="Reporter">
          <a href={profileHref(report.reporter.id)}>{report.reporter.name}</a>
        </Fact>
        {author ? (
          <Fact
            label={
              report.kind === 'translation' ? 'Translator' : 'Region author'
            }
          >
            <a href={profileHref(author.id)}>{author.name}</a>
          </Fact>
        ) : null}
        <Fact label="Artwork">
          <a href={artworkHref(report.region.illustId)}>
            Artwork {report.region.illustId}
          </a>
        </Fact>
      </dl>
      {report.kind === 'translation' && report.candidate ? (
        <div className="moderation-text-grid">
          <TextBlock label="Original" text={report.region.original} />
          <TextBlock
            label="Reported translation"
            text={report.candidate.text}
            extra={
              <p className="moderation-meta">
                <span className="popyomi-chip">
                  {languageLabel(report.candidate.language)}
                </span>
                {report.candidate.deleted ? ' Translation deleted.' : null}
              </p>
            }
          />
        </div>
      ) : null}
      {report.kind === 'region_edit' ? (
        textChanged ? (
          <div className="moderation-text-grid">
            <TextBlock label="Current original" text={report.region.original} />
            <TextBlock
              label="Suggested original"
              text={report.suggestedText ?? ''}
            />
          </div>
        ) : (
          <TextBlock label="Original" text={report.region.original} />
        )
      ) : null}
      <section className="moderation-block">
        <h3>Region</h3>
        <RegionPreview
          illustId={report.region.illustId}
          pageIndex={report.region.pageIndex}
          current={report.region.box}
          suggested={boxChanged ? report.suggestedBox : null}
        />
        {report.region.deleted ? (
          <p className="moderation-meta">Region deleted.</p>
        ) : null}
      </section>
      {report.note ? <TextBlock label="Note" text={report.note} /> : null}
      <div className="moderation-actions">
        <button
          type="button"
          className="popyomi-button"
          disabled={busy}
          onClick={() => {
            void run('dismiss');
          }}
        >
          Dismiss
        </button>
        <button
          type="button"
          className="popyomi-button"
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
            className="popyomi-button popyomi-button-danger"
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
            className="popyomi-button popyomi-button-primary"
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
          className="popyomi-button"
          disabled={loadingMore}
          onClick={onLoadMore}
        >
          Load more
        </button>
      ) : null}
    </div>
  );
}
