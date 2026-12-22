import { languageLabel } from '../../lib/languages';
import type { LanguageCode, VoteValue, Votes } from '../../lib/storage';
import {
  canDeleteCandidate,
  canDeleteRegion,
  canModerate,
  type Viewer,
} from '../../lib/permissions';
import { orderOthers, pickCandidate } from '../../lib/translation';
import type {
  RestrictionKind,
  TextRegion,
  TranslationCandidate,
} from '../../lib/types';
import type { Rect } from '../geometry';
import { ConfirmDelete } from './ConfirmDelete';

export type TranslationPanelProps = {
  box: Rect;
  original: string;
  region?: Pick<TextRegion, 'id' | 'authorId'>;
  languages: readonly LanguageCode[];
  candidates: readonly TranslationCandidate[];
  votes: Votes;
  viewer?: Viewer;
  lockedCandidateIds?: readonly string[];
  voteError?: string | null;
  voteNotice?: string | null;
  moderationError?: string | null;
  onClose: () => void;
  onVote: (candidateId: string, value: VoteValue | null) => void;
  onAddTranslation?: () => void;
  onDeleteRegion?: () => void;
  onDeleteCandidate?: (candidateId: string) => void;
  onRestrictUser?: (userId: string, kind: RestrictionKind | null) => void;
};

const DEFAULT_VIEWER: Viewer = {
  userId: null,
  role: 'user',
  source: 'mock',
};

function restrictionLabel(until: string): string {
  if (until === 'permanent') {
    return 'Banned';
  }
  const date = new Date(until);
  if (Number.isNaN(date.getTime())) {
    return `Timed out until ${until}`;
  }
  return `Timed out until ${date.toLocaleString()}`;
}

function VoteButtons({
  candidateId,
  vote,
  locked,
  onVote,
}: {
  candidateId: string;
  vote: VoteValue | undefined;
  locked: boolean;
  onVote: (candidateId: string, value: VoteValue | null) => void;
}) {
  return (
    <span className="pixiv-lingo-votes">
      <button
        type="button"
        className="pl-button pl-button-icon"
        aria-label="Upvote"
        aria-pressed={vote === 1}
        disabled={locked}
        onClick={() => {
          onVote(candidateId, vote === 1 ? null : 1);
        }}
      >
        Up
      </button>
      <button
        type="button"
        className="pl-button pl-button-icon"
        aria-label="Downvote"
        aria-pressed={vote === -1}
        disabled={locked}
        onClick={() => {
          onVote(candidateId, vote === -1 ? null : -1);
        }}
      >
        Down
      </button>
    </span>
  );
}

function ModeratorActions({
  candidate,
  onRestrictUser,
}: {
  candidate: TranslationCandidate;
  onRestrictUser: (userId: string, kind: RestrictionKind | null) => void;
}) {
  const restriction = candidate.authorRestriction;
  if (restriction) {
    return (
      <span className="pixiv-lingo-moderation">
        <span className="pixiv-lingo-restriction">
          {restrictionLabel(restriction.until)}
        </span>
        <button
          type="button"
          className="pl-button"
          onClick={() => {
            onRestrictUser(candidate.authorId, null);
          }}
        >
          Lift
        </button>
      </span>
    );
  }

  return (
    <span className="pixiv-lingo-moderation">
      <button
        type="button"
        className="pl-button"
        onClick={() => {
          onRestrictUser(candidate.authorId, 'timeout_1d');
        }}
      >
        Time out 1 day
      </button>
      <button
        type="button"
        className="pl-button"
        onClick={() => {
          onRestrictUser(candidate.authorId, 'timeout_7d');
        }}
      >
        Time out 7 days
      </button>
      <button
        type="button"
        className="pl-button pl-button-danger"
        onClick={() => {
          onRestrictUser(candidate.authorId, 'ban');
        }}
      >
        Ban
      </button>
    </span>
  );
}

function CandidateCard({
  candidate,
  vote,
  locked,
  featured,
  viewer,
  onVote,
  onDeleteCandidate,
  onRestrictUser,
}: {
  candidate: TranslationCandidate;
  vote: VoteValue | undefined;
  locked: boolean;
  featured: boolean;
  viewer: Viewer;
  onVote: (candidateId: string, value: VoteValue | null) => void;
  onDeleteCandidate?: (candidateId: string) => void;
  onRestrictUser?: (userId: string, kind: RestrictionKind | null) => void;
}) {
  const showDelete =
    Boolean(onDeleteCandidate) && canDeleteCandidate(candidate, viewer);
  const showModerate = Boolean(onRestrictUser) && canModerate(viewer);

  return (
    <div
      className={
        featured
          ? 'pixiv-lingo-candidate pixiv-lingo-shown'
          : 'pixiv-lingo-candidate'
      }
      data-candidate-id={candidate.id}
    >
      <div className="pixiv-lingo-candidate-body">
        <span className="pixiv-lingo-language-tag pl-chip">
          {languageLabel(candidate.language)}
        </span>
        <p className="pixiv-lingo-candidate-text">{candidate.text}</p>
        <p className="pixiv-lingo-candidate-meta">
          {candidate.authorId} · +{candidate.upvotes} −{candidate.downvotes}
        </p>
        {showModerate && onRestrictUser ? (
          <ModeratorActions
            candidate={candidate}
            onRestrictUser={onRestrictUser}
          />
        ) : null}
        {showDelete && onDeleteCandidate ? (
          <ConfirmDelete
            onConfirm={() => {
              onDeleteCandidate(candidate.id);
            }}
          />
        ) : null}
      </div>
      <VoteButtons
        candidateId={candidate.id}
        vote={vote}
        locked={locked}
        onVote={onVote}
      />
    </div>
  );
}

export function TranslationPanel({
  box,
  original,
  region,
  languages,
  candidates,
  votes,
  viewer = DEFAULT_VIEWER,
  lockedCandidateIds = [],
  voteError = null,
  voteNotice = null,
  moderationError = null,
  onClose,
  onVote,
  onAddTranslation,
  onDeleteRegion,
  onDeleteCandidate,
  onRestrictUser,
}: TranslationPanelProps) {
  const shown = pickCandidate(candidates, languages);
  const others = orderOthers(candidates, languages, shown?.id ?? null);
  const locked = new Set(lockedCandidateIds);
  const width = 280;
  const left = Math.max(
    8,
    Math.min(box.x, (globalThis.innerWidth || width) - width - 8),
  );
  const top = Math.max(8, box.y + box.height);
  const showRegionDelete =
    Boolean(onDeleteRegion) &&
    Boolean(region) &&
    canDeleteRegion(region ?? {}, candidates, viewer);

  return (
    <div
      className="pixiv-lingo-panel pl-surface"
      role="dialog"
      aria-label="Translation details"
      style={{ left, top, width }}
    >
      <div className="pixiv-lingo-panel-header">
        <p className="pixiv-lingo-original">{original}</p>
        <span className="pixiv-lingo-panel-header-actions">
          {showRegionDelete && onDeleteRegion ? (
            <ConfirmDelete onConfirm={onDeleteRegion} />
          ) : null}
          <button
            type="button"
            className="pl-button pl-button-ghost pl-button-icon"
            aria-label="Close"
            onClick={onClose}
          >
            ×
          </button>
        </span>
      </div>
      {shown ? (
        <CandidateCard
          candidate={shown}
          vote={votes[shown.id]}
          locked={locked.has(shown.id)}
          featured
          viewer={viewer}
          onVote={onVote}
          onDeleteCandidate={onDeleteCandidate}
          onRestrictUser={onRestrictUser}
        />
      ) : (
        <p className="pixiv-lingo-unavailable">Translation unavailable</p>
      )}
      {others.length > 0 ? (
        <ul className="pixiv-lingo-others">
          {others.map((candidate) => (
            <li key={candidate.id}>
              <CandidateCard
                candidate={candidate}
                vote={votes[candidate.id]}
                locked={locked.has(candidate.id)}
                featured={false}
                viewer={viewer}
                onVote={onVote}
                onDeleteCandidate={onDeleteCandidate}
                onRestrictUser={onRestrictUser}
              />
            </li>
          ))}
        </ul>
      ) : null}
      {voteError ? <p className="pixiv-lingo-vote-error">{voteError}</p> : null}
      {voteNotice ? (
        <p className="pixiv-lingo-vote-notice">{voteNotice}</p>
      ) : null}
      {moderationError ? (
        <p className="pixiv-lingo-vote-error">{moderationError}</p>
      ) : null}
      {onAddTranslation ? (
        <div className="pixiv-lingo-submit-actions">
          <button
            type="button"
            className="pl-button pl-button-secondary"
            onClick={onAddTranslation}
          >
            Add translation
          </button>
        </div>
      ) : null}
    </div>
  );
}
