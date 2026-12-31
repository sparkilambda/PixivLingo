import { sendClearProfile } from '../../lib/messages';
import type { ProfileModeration } from '../../lib/types';

function formatWhen(value: string | null): string | null {
  if (!value) {
    return null;
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }
  return date.toLocaleString();
}

function restrictionActionLabel(action: string): string {
  if (action === 'timeout') {
    return 'Time out';
  }
  if (action === 'ban') {
    return 'Ban';
  }
  if (action === 'lift') {
    return 'Lift';
  }
  if (action === 'clear_profile') {
    return 'Clear bio and links';
  }
  return action;
}

export function ModeratorSections({
  userId,
  moderation,
  canClear,
  onCleared,
}: {
  userId: string;
  moderation: ProfileModeration;
  canClear: boolean;
  onCleared: () => Promise<void> | void;
}) {
  return (
    <div className="profile-moderation">
      {canClear ? (
        <div className="profile-actions">
          <button
            type="button"
            className="popyomi-button popyomi-button-danger"
            onClick={() => {
              void sendClearProfile(userId).then(async (response) => {
                if (response.ok) {
                  await onCleared();
                }
              });
            }}
          >
            Clear bio and links
          </button>
        </div>
      ) : null}
      <h2>Deleted contributions</h2>
      {moderation.deleted.length === 0 ? (
        <p className="profile-meta">No deleted contributions.</p>
      ) : (
        <ul className="profile-activity">
          {moderation.deleted.map((item) => (
            <li key={`${item.kind}-${item.id}`}>
              <div className="profile-activity-head">
                <span>{item.kind === 'region' ? 'Region' : 'Translation'}</span>
                <span className="profile-meta">{item.deletedBy}</span>
                <span className="profile-meta">
                  {formatWhen(item.deletedAt) ?? item.deletedAt}
                </span>
              </div>
              <p className="profile-activity-text">{item.text}</p>
              <a href={`https://www.pixiv.net/artworks/${item.illustId}`}>
                Artwork {item.illustId}
              </a>
            </li>
          ))}
        </ul>
      )}
      <h2>Restriction history</h2>
      {moderation.restrictions.length === 0 ? (
        <p className="profile-meta">No restriction history.</p>
      ) : (
        <ul className="profile-activity">
          {moderation.restrictions.map((item) => (
            <li key={`${item.action}-${item.createdAt}-${item.moderator.id}`}>
              <div className="profile-activity-head">
                <span>{restrictionActionLabel(item.action)}</span>
                <span className="profile-meta">{item.moderator.name}</span>
                {item.until ? (
                  <span className="profile-meta">
                    Until {formatWhen(item.until) ?? item.until}
                  </span>
                ) : null}
                <span className="profile-meta">
                  {formatWhen(item.createdAt) ?? item.createdAt}
                </span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
