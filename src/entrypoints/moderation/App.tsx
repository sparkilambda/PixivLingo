import { useEffect, useState } from 'react';
import { PROVIDER_SOURCE, type ProviderSource } from '../../lib/build-flags';
import {
  requestAuthSession,
  requestModerationLog,
  requestReports,
} from '../../lib/messages';
import type { ModerationLogEntry, Report } from '../../lib/types';
import { LogTab } from './LogTab';
import { ReportsTab } from './ReportsTab';

type Tab = 'reports' | 'log';

type PageState =
  | { kind: 'loading' }
  | { kind: 'mock' }
  | { kind: 'signed-out' }
  | { kind: 'forbidden' }
  | { kind: 'unavailable' }
  | {
      kind: 'ready';
      reports: Report[];
      reportsCursor: string | null;
      log: ModerationLogEntry[];
      logCursor: string | null;
      logLoaded: boolean;
    };

async function loadPage(source: ProviderSource): Promise<PageState> {
  if (source === 'mock') {
    return { kind: 'mock' };
  }

  const session = await requestAuthSession();
  if (!session) {
    return { kind: 'signed-out' };
  }
  if (session.role !== 'moderator') {
    return { kind: 'forbidden' };
  }

  const reports = await requestReports();
  if (!reports.ok) {
    if (reports.error === 'unauthorized') {
      return { kind: 'signed-out' };
    }
    if (reports.error === 'forbidden') {
      return { kind: 'forbidden' };
    }
    return { kind: 'unavailable' };
  }

  return {
    kind: 'ready',
    reports: reports.value.reports,
    reportsCursor: reports.value.nextCursor,
    log: [],
    logCursor: null,
    logLoaded: false,
  };
}

export default function App({
  source = PROVIDER_SOURCE,
}: {
  source?: ProviderSource;
}) {
  const [state, setState] = useState<PageState>({ kind: 'loading' });
  const [tab, setTab] = useState<Tab>('reports');
  const [loadingMore, setLoadingMore] = useState(false);
  const [pageError, setPageError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void loadPage(source).then((next) => {
      if (!cancelled) {
        setState(next);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [source]);

  const loadLog = async () => {
    const result = await requestModerationLog();
    if (!result.ok) {
      setPageError('Could not load the moderation log. Try again.');
      return;
    }
    setState((current) => {
      if (current.kind !== 'ready') {
        return current;
      }
      return {
        ...current,
        log: result.value.entries,
        logCursor: result.value.nextCursor,
        logLoaded: true,
      };
    });
  };

  const loadMoreReports = async () => {
    if (state.kind !== 'ready' || !state.reportsCursor) {
      return;
    }
    const cursor = state.reportsCursor;
    setLoadingMore(true);
    const result = await requestReports(cursor);
    setLoadingMore(false);
    if (!result.ok) {
      setPageError('Could not load more reports. Try again.');
      return;
    }
    setState((current) => {
      if (current.kind !== 'ready') {
        return current;
      }
      return {
        ...current,
        reports: [...current.reports, ...result.value.reports],
        reportsCursor: result.value.nextCursor,
      };
    });
  };

  const loadMoreLog = async () => {
    if (state.kind !== 'ready' || !state.logCursor) {
      return;
    }
    const cursor = state.logCursor;
    setLoadingMore(true);
    const result = await requestModerationLog(cursor);
    setLoadingMore(false);
    if (!result.ok) {
      setPageError('Could not load more log entries. Try again.');
      return;
    }
    setState((current) => {
      if (current.kind !== 'ready') {
        return current;
      }
      return {
        ...current,
        log: [...current.log, ...result.value.entries],
        logCursor: result.value.nextCursor,
      };
    });
  };

  if (state.kind === 'loading') {
    return (
      <main className="moderation-page">
        <h1>Moderation</h1>
        <p>Loading…</p>
      </main>
    );
  }

  if (state.kind === 'mock') {
    return (
      <main className="moderation-page">
        <h1>Moderation</h1>
        <p>Moderation is remote only.</p>
      </main>
    );
  }

  if (state.kind === 'signed-out') {
    return (
      <main className="moderation-page">
        <h1>Moderation</h1>
        <p>Sign in from the Popyomi popup to moderate.</p>
      </main>
    );
  }

  if (state.kind === 'forbidden') {
    return (
      <main className="moderation-page">
        <h1>Moderation</h1>
        <p>You cannot view this page.</p>
      </main>
    );
  }

  if (state.kind === 'unavailable') {
    return (
      <main className="moderation-page">
        <h1>Moderation</h1>
        <p>Could not load moderation. Try again.</p>
      </main>
    );
  }

  return (
    <main className="moderation-page">
      <h1>Moderation</h1>
      <div className="moderation-tabs" role="tablist">
        <button
          type="button"
          role="tab"
          id="tab-reports"
          aria-controls="panel-reports"
          aria-selected={tab === 'reports'}
          className="popyomi-button"
          onClick={() => {
            setTab('reports');
          }}
        >
          Reports
        </button>
        <button
          type="button"
          role="tab"
          id="tab-log"
          aria-controls="panel-log"
          aria-selected={tab === 'log'}
          className="popyomi-button"
          onClick={() => {
            setTab('log');
            if (!state.logLoaded) {
              void loadLog();
            }
          }}
        >
          Log
        </button>
      </div>
      {pageError ? (
        <p className="moderation-error" aria-live="polite">
          {pageError}
        </p>
      ) : null}
      <div
        role="tabpanel"
        id="panel-reports"
        aria-labelledby="tab-reports"
        hidden={tab !== 'reports'}
      >
        <ReportsTab
          reports={state.reports}
          nextCursor={state.reportsCursor}
          loadingMore={loadingMore}
          onLoadMore={() => {
            void loadMoreReports();
          }}
          onResolved={(reportId) => {
            setState((current) => {
              if (current.kind !== 'ready') {
                return current;
              }
              return {
                ...current,
                reports: current.reports.filter(
                  (report) => report.id !== reportId,
                ),
              };
            });
          }}
        />
      </div>
      <div
        role="tabpanel"
        id="panel-log"
        aria-labelledby="tab-log"
        hidden={tab !== 'log'}
      >
        {state.logLoaded ? (
          <LogTab
            entries={state.log}
            nextCursor={state.logCursor}
            loadingMore={loadingMore}
            onLoadMore={() => {
              void loadMoreLog();
            }}
          />
        ) : (
          <p>Loading…</p>
        )}
      </div>
    </main>
  );
}
