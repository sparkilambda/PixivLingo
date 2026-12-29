import { useId, useState } from 'react';
import { achievementById } from '../../lib/achievements';
import type { UserAchievement } from '../../lib/types';

function formatWhen(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }
  return date.toLocaleString();
}

export function AchievementBadge({
  achievement,
}: {
  achievement: UserAchievement;
}) {
  const definition = achievementById(achievement.id);
  const cardId = useId();
  const [open, setOpen] = useState(false);
  if (!definition) {
    return null;
  }

  return (
    <div
      className="achievement"
      onMouseEnter={() => {
        setOpen(true);
      }}
      onMouseLeave={() => {
        setOpen(false);
      }}
    >
      <button
        type="button"
        className="achievement-badge"
        aria-label={`${definition.title}, level ${achievement.level}`}
        aria-describedby={open ? cardId : undefined}
        aria-expanded={open}
        onFocus={() => {
          setOpen(true);
        }}
        onBlur={() => {
          setOpen(false);
        }}
      >
        <span className="achievement-letter" aria-hidden="true">
          {definition.letter}
        </span>
        <span className="achievement-level" aria-hidden="true">
          x{achievement.level}
        </span>
      </button>
      {open ? (
        <div className="achievement-card" id={cardId} role="tooltip">
          <div className="achievement-card-head">
            <span className="achievement-letter" aria-hidden="true">
              {definition.letter}
            </span>
            <p className="achievement-title">
              {definition.title}{' '}
              <span className="achievement-level">x{achievement.level}</span>
            </p>
          </div>
          <p className="achievement-description">{definition.description}</p>
          <p className="achievement-history-label">History</p>
          <ul className="achievement-history">
            {achievement.history.map((entry) => (
              <li key={`${achievement.id}-${entry.level}`}>
                Level {entry.level} unlocked on {formatWhen(entry.unlockedAt)}
                {entry.illustId ? (
                  <>
                    {' '}
                    <a
                      href={`https://www.pixiv.net/artworks/${entry.illustId}`}
                    >
                      Artwork {entry.illustId}
                    </a>
                  </>
                ) : null}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
