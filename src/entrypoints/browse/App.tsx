import { useEffect, useState } from 'react';
import {
  LANGUAGE_CODES,
  isLanguageCode,
  languageLabel,
  type LanguageCode,
} from '../../lib/languages';
import {
  requestBrowseRecent,
  requestBrowseRequested,
  requestBrowseTranslated,
  requestBrowseUntranslated,
} from '../../lib/messages';
import {
  getBrowseShowR18,
  getLanguages,
  setBrowseShowR18,
} from '../../lib/storage';
import type {
  BrowseRegionEntry,
  BrowseRequestedEntry,
  BrowseTranslatedEntry,
  BrowseTranslationEntry,
} from '../../lib/types';
import { PostCard } from './PostCard';

type Tab = 'translated' | 'requested' | 'recent' | 'untranslated';

type ListState<T> =
  | { kind: 'loading' }
  | { kind: 'unavailable' }
  | { kind: 'ready'; entries: T[]; nextCursor: string | null };

const TABS: { id: Tab; label: string }[] = [
  { id: 'translated', label: 'Translated' },
  { id: 'requested', label: 'Requested' },
  { id: 'recent', label: 'Recent translations' },
  { id: 'untranslated', label: 'Untranslated regions' },
];

function languageOrAny(value: string): LanguageCode | null {
  return isLanguageCode(value) ? value : null;
}

export default function App() {
  const [tab, setTab] = useState<Tab>('translated');
  const [language, setLanguage] = useState<LanguageCode | null>(null);
  const [ready, setReady] = useState(false);
  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [showR18, setShowR18] = useState(false);
  const [translated, setTranslated] = useState<
    ListState<BrowseTranslatedEntry>
  >({ kind: 'loading' });
  const [requested, setRequested] = useState<ListState<BrowseRequestedEntry>>({
    kind: 'loading',
  });
  const [recent, setRecent] = useState<ListState<BrowseTranslationEntry>>({
    kind: 'loading',
  });
  const [untranslated, setUntranslated] = useState<
    ListState<BrowseRegionEntry>
  >({ kind: 'loading' });

  useEffect(() => {
    let cancelled = false;
    void Promise.all([getLanguages(), getBrowseShowR18()]).then(
      ([languages, storedShowR18]) => {
        if (cancelled) {
          return;
        }
        setLanguage(languages[0] ?? 'en');
        setShowR18(storedShowR18);
        setReady(true);
      },
    );
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const handle = window.setTimeout(() => {
      setDebouncedQuery(query.trim());
    }, 300);
    return () => {
      window.clearTimeout(handle);
    };
  }, [query]);

  useEffect(() => {
    if (!ready) {
      return;
    }
    let cancelled = false;

    async function load(): Promise<void> {
      if (tab === 'translated') {
        setTranslated({ kind: 'loading' });
        const result = await requestBrowseTranslated({
          language,
          q: debouncedQuery,
        });
        if (cancelled) {
          return;
        }
        setTranslated(
          result.ok
            ? {
                kind: 'ready',
                entries: result.value.entries,
                nextCursor: result.value.nextCursor,
              }
            : { kind: 'unavailable' },
        );
        return;
      }
      if (tab === 'requested') {
        const requestedLanguage = language ?? 'en';
        setRequested({ kind: 'loading' });
        const result = await requestBrowseRequested({
          language: requestedLanguage,
        });
        if (cancelled) {
          return;
        }
        setRequested(
          result.ok
            ? {
                kind: 'ready',
                entries: result.value.entries,
                nextCursor: result.value.nextCursor,
              }
            : { kind: 'unavailable' },
        );
        return;
      }
      if (tab === 'recent') {
        setRecent({ kind: 'loading' });
        const result = await requestBrowseRecent({ language });
        if (cancelled) {
          return;
        }
        setRecent(
          result.ok
            ? {
                kind: 'ready',
                entries: result.value.entries,
                nextCursor: result.value.nextCursor,
              }
            : { kind: 'unavailable' },
        );
        return;
      }
      setUntranslated({ kind: 'loading' });
      const result = await requestBrowseUntranslated({ language });
      if (cancelled) {
        return;
      }
      setUntranslated(
        result.ok
          ? {
              kind: 'ready',
              entries: result.value.entries,
              nextCursor: result.value.nextCursor,
            }
          : { kind: 'unavailable' },
      );
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [debouncedQuery, language, ready, tab]);

  async function loadMore(): Promise<void> {
    if (tab === 'translated' && translated.kind === 'ready') {
      const result = await requestBrowseTranslated({
        language,
        q: debouncedQuery,
        cursor: translated.nextCursor,
      });
      if (!result.ok) {
        return;
      }
      setTranslated({
        kind: 'ready',
        entries: [...translated.entries, ...result.value.entries],
        nextCursor: result.value.nextCursor,
      });
      return;
    }
    if (tab === 'requested' && requested.kind === 'ready') {
      const result = await requestBrowseRequested({
        language: language ?? 'en',
        cursor: requested.nextCursor,
      });
      if (!result.ok) {
        return;
      }
      setRequested({
        kind: 'ready',
        entries: [...requested.entries, ...result.value.entries],
        nextCursor: result.value.nextCursor,
      });
      return;
    }
    if (tab === 'recent' && recent.kind === 'ready') {
      const result = await requestBrowseRecent({
        language,
        cursor: recent.nextCursor,
      });
      if (!result.ok) {
        return;
      }
      setRecent({
        kind: 'ready',
        entries: [...recent.entries, ...result.value.entries],
        nextCursor: result.value.nextCursor,
      });
      return;
    }
    if (tab === 'untranslated' && untranslated.kind === 'ready') {
      const result = await requestBrowseUntranslated({
        language,
        cursor: untranslated.nextCursor,
      });
      if (!result.ok) {
        return;
      }
      setUntranslated({
        kind: 'ready',
        entries: [...untranslated.entries, ...result.value.entries],
        nextCursor: result.value.nextCursor,
      });
    }
  }

  const current =
    tab === 'translated'
      ? translated
      : tab === 'requested'
        ? requested
        : tab === 'recent'
          ? recent
          : untranslated;

  return (
    <main className="browse-page">
      <h1>Browse</h1>
      <div className="browse-tabs" role="tablist">
        {TABS.map((entry) => (
          <button
            key={entry.id}
            type="button"
            role="tab"
            aria-selected={tab === entry.id}
            className="pl-button pl-button-secondary"
            onClick={() => {
              setTab(entry.id);
            }}
          >
            {entry.label}
          </button>
        ))}
      </div>
      <div className="browse-toolbar">
        <label>
          Language
          <select
            value={tab === 'requested' ? (language ?? 'en') : (language ?? '')}
            onChange={(event) => {
              setLanguage(languageOrAny(event.target.value));
            }}
          >
            {tab === 'requested' ? null : <option value="">Any</option>}
            {LANGUAGE_CODES.map((code) => (
              <option key={code} value={code}>
                {languageLabel(code)}
              </option>
            ))}
          </select>
        </label>
        {tab === 'translated' ? (
          <label>
            Search
            <input
              type="search"
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
              }}
            />
          </label>
        ) : null}
        <label>
          <input
            type="checkbox"
            checked={showR18}
            onChange={(event) => {
              const next = event.target.checked;
              setShowR18(next);
              void setBrowseShowR18(next);
            }}
          />
          Show R-18 thumbnails
        </label>
      </div>
      {current.kind === 'loading' ? <p>Loading…</p> : null}
      {current.kind === 'unavailable' ? (
        <p>The list is unavailable right now.</p>
      ) : null}
      {current.kind === 'ready' && current.entries.length === 0 ? (
        <p>No entries.</p>
      ) : null}
      {tab === 'translated' && translated.kind === 'ready' ? (
        <ul className="browse-list">
          {translated.entries.map((entry) => (
            <PostCard
              key={entry.illustId}
              illustId={entry.illustId}
              post={entry.post}
              showR18={showR18}
            >
              <p className="browse-meta">{entry.languages.join(', ')}</p>
            </PostCard>
          ))}
        </ul>
      ) : null}
      {tab === 'requested' && requested.kind === 'ready' ? (
        <ul className="browse-list">
          {requested.entries.map((entry) => (
            <PostCard
              key={entry.illustId}
              illustId={entry.illustId}
              post={entry.post}
              showR18={showR18}
            >
              <p className="browse-meta">
                {entry.count} {entry.count === 1 ? 'request' : 'requests'}
                {entry.hasTranslations ? ' · has translations' : ''}
              </p>
            </PostCard>
          ))}
        </ul>
      ) : null}
      {tab === 'recent' && recent.kind === 'ready' ? (
        <ul className="browse-list">
          {recent.entries.map((entry) => (
            <PostCard
              key={entry.candidateId}
              illustId={entry.illustId}
              post={entry.post}
              showR18={showR18}
            >
              <p>{entry.text}</p>
              <p className="browse-meta">{entry.original}</p>
            </PostCard>
          ))}
        </ul>
      ) : null}
      {tab === 'untranslated' && untranslated.kind === 'ready' ? (
        <ul className="browse-list">
          {untranslated.entries.map((entry) => (
            <PostCard
              key={entry.regionId}
              illustId={entry.illustId}
              post={entry.post}
              pageIndex={entry.pageIndex}
              showR18={showR18}
            >
              <p>{entry.original}</p>
            </PostCard>
          ))}
        </ul>
      ) : null}
      {current.kind === 'ready' && current.nextCursor ? (
        <button
          type="button"
          className="pl-button"
          onClick={() => {
            void loadMore();
          }}
        >
          Load more
        </button>
      ) : null}
    </main>
  );
}
