import type { ModerationLogEntry } from '../../lib/types';
import { actionLabel, artworkHref, formatWhen, profileHref } from './format';

function targetLabel(entry: ModerationLogEntry): string {
  if (entry.targetType === 'report') {
    if (entry.reportKind === 'translation') {
      return 'Translation report';
    }
    if (entry.reportKind === 'region_edit') {
      return 'Region edit report';
    }
    return 'Report';
  }
  if (entry.targetType === 'user') {
    return entry.targetName ?? entry.targetId;
  }
  if (entry.targetType === 'candidate') {
    return 'Translation';
  }
  return 'Region';
}

function LogRow({ entry }: { entry: ModerationLogEntry }) {
  const when = formatWhen(entry.createdAt);
  const until = formatWhen(entry.until);

  return (
    <li className="moderation-row">
      <div className="moderation-row-head">
        <span>{actionLabel(entry.action)}</span>
        {when ? <span className="moderation-meta">{when}</span> : null}
      </div>
      <p className="moderation-meta">
        Actor: <a href={profileHref(entry.actor.id)}>{entry.actor.name}</a>
      </p>
      <p className="moderation-links">
        {entry.targetType === 'user' ? (
          <a href={profileHref(entry.targetId)}>{targetLabel(entry)}</a>
        ) : (
          <span>{targetLabel(entry)}</span>
        )}
        {entry.illustId ? (
          <a href={artworkHref(entry.illustId)}>Artwork {entry.illustId}</a>
        ) : null}
      </p>
      {until ? <p className="moderation-meta">Until {until}</p> : null}
    </li>
  );
}

export function LogTab({
  entries,
  nextCursor,
  loadingMore,
  onLoadMore,
}: {
  entries: ModerationLogEntry[];
  nextCursor: string | null;
  loadingMore: boolean;
  onLoadMore: () => void;
}) {
  if (entries.length === 0) {
    return <p className="moderation-meta">No moderation actions.</p>;
  }

  return (
    <div>
      <ul className="moderation-list">
        {entries.map((entry) => (
          <LogRow key={entry.id} entry={entry} />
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
