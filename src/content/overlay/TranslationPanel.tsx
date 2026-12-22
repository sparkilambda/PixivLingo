import { useState } from 'react';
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

export type PanelMessage = {
  targetId: string | 'region';
  tone: 'error' | 'notice';
  text: string;
};

export type TranslationPanelProps = {
  box: Rect;
  original: string;
  region?: Pick<TextRegion, 'id' | 'authorId'>;
  languages: readonly LanguageCode[];
  candidates: readonly TranslationCandidate[];
  votes: Votes;
  viewer?: Viewer;
  lockedCandidateIds?: readonly string[];
  panelMessage?: PanelMessage | null;
  onClose: () => void;
  onVote: (candidateId: string, value: VoteValue | null) => void;
  onAddTranslation?: () => void;
  onDeleteRegion?: () => void;
  onDeleteCandidate?: (candidateId: string) => void;
  onRestrictUser?: (
    userId: string,
    kind: RestrictionKind | null,
    candidateId: string,
  ) => void;
};

const DEFAULT_VIEWER: Viewer = {
  userId: null,
  role: 'user',
  source: 'mock',
};

const PAGE_SIZE = 3;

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

function ThumbIcon({ down = false }: { down?: boolean }) {
  return (
    <svg
      className="pixiv-lingo-vote-icon"
      viewBox="0 0 24 24"
      width="14"
      height="14"
      aria-hidden="true"
      focusable="false"
    >
      {down ? (
        <path
          fill="currentColor"
          d="M15 3H6c-.83 0-1.54.5-1.84 1.22l-3.02 7.05c-.09.23-.14.47-.14.73v2c0 1.1.9 2 2 2h6.31l-.95 4.57-.03.32c0 .41.17.79.44 1.06L9.83 23l6.59-6.59c.36-.36.58-.86.58-1.41V5c0-1.1-.9-2-2-2zm4 0v12h4V3h-4z"
        />
      ) : (
        <path
          fill="currentColor"
          d="M1 21h4V9H1v12zm22-11c0-1.1-.9-2-2-2h-6.31l.95-4.57.03-.32c0-.41-.17-.79-.44-1.06L14.17 1 7.59 7.59C7.22 7.95 7 8.45 7 9v10c0 1.1.9 2 2 2h9c.83 0 1.54-.5 1.84-1.22l3.02-7.05c.09-.23.14-.47.14-.73v-2z"
        />
      )}
    </svg>
  );
}

function VoteButtons({
  candidate,
  vote,
  locked,
  onVote,
}: {
  candidate: TranslationCandidate;
  vote: VoteValue | undefined;
  locked: boolean;
  onVote: (candidateId: string, value: VoteValue | null) => void;
}) {
  const upCountId = `pixiv-lingo-upvotes-${candidate.id}`;
  const downCountId = `pixiv-lingo-downvotes-${candidate.id}`;

  return (
    <span className="pixiv-lingo-votes">
      <button
        type="button"
        className="pl-button pl-button-icon"
        aria-label="Upvote"
        aria-describedby={upCountId}
        aria-pressed={vote === 1}
        disabled={locked}
        onClick={() => {
          onVote(candidate.id, vote === 1 ? null : 1);
        }}
      >
        <ThumbIcon />
        <span id={upCountId}>{candidate.upvotes}</span>
      </button>
      <button
        type="button"
        className="pl-button pl-button-icon"
        aria-label="Downvote"
        aria-describedby={downCountId}
        aria-pressed={vote === -1}
        disabled={locked}
        onClick={() => {
          onVote(candidate.id, vote === -1 ? null : -1);
        }}
      >
        <ThumbIcon down />
        <span id={downCountId}>{candidate.downvotes}</span>
      </button>
    </span>
  );
}

function ModeratorActions({
  candidate,
  onRestrictUser,
}: {
  candidate: TranslationCandidate;
  onRestrictUser: (
    userId: string,
    kind: RestrictionKind | null,
    candidateId: string,
  ) => void;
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
            onRestrictUser(candidate.authorId, null, candidate.id);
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
          onRestrictUser(candidate.authorId, 'timeout_1d', candidate.id);
        }}
      >
        Time out 1 day
      </button>
      <button
        type="button"
        className="pl-button"
        onClick={() => {
          onRestrictUser(candidate.authorId, 'timeout_7d', candidate.id);
        }}
      >
        Time out 7 days
      </button>
      <button
        type="button"
        className="pl-button pl-button-danger"
        onClick={() => {
          onRestrictUser(candidate.authorId, 'ban', candidate.id);
        }}
      >
        Ban
      </button>
    </span>
  );
}

function CardMessage({ message }: { message: PanelMessage }) {
  return (
    <p
      className={
        message.tone === 'error'
          ? 'pixiv-lingo-card-message is-error'
          : 'pixiv-lingo-card-message is-notice'
      }
    >
      {message.text}
    </p>
  );
}

function CandidateCard({
  candidate,
  vote,
  locked,
  featured,
  viewer,
  message,
  onVote,
  onDeleteCandidate,
  onRestrictUser,
}: {
  candidate: TranslationCandidate;
  vote: VoteValue | undefined;
  locked: boolean;
  featured: boolean;
  viewer: Viewer;
  message: PanelMessage | null;
  onVote: (candidateId: string, value: VoteValue | null) => void;
  onDeleteCandidate?: (candidateId: string) => void;
  onRestrictUser?: (
    userId: string,
    kind: RestrictionKind | null,
    candidateId: string,
  ) => void;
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
        <p className="pixiv-lingo-candidate-meta">{candidate.authorId}</p>
      </div>
      <div className="pixiv-lingo-candidate-footer">
        <VoteButtons
          candidate={candidate}
          vote={vote}
          locked={locked}
          onVote={onVote}
        />
        {showDelete || showModerate ? (
          <span className="pixiv-lingo-candidate-actions">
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
          </span>
        ) : null}
      </div>
      {message ? <CardMessage message={message} /> : null}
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
  panelMessage = null,
  onClose,
  onVote,
  onAddTranslation,
  onDeleteRegion,
  onDeleteCandidate,
  onRestrictUser,
}: TranslationPanelProps) {
  const shown = pickCandidate(candidates, languages);
  const others = orderOthers(candidates, languages, shown?.id ?? null);
  const ordered = shown ? [shown, ...others] : others;
  const pageCount = Math.max(1, Math.ceil(ordered.length / PAGE_SIZE));
  const [page, setPage] = useState(1);
  const currentPage = Math.min(page, pageCount);
  const pageStart = (currentPage - 1) * PAGE_SIZE;
  const pageCandidates = ordered.slice(pageStart, pageStart + PAGE_SIZE);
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
      {panelMessage?.targetId === 'region' ? (
        <CardMessage message={panelMessage} />
      ) : null}
      {shown ? null : (
        <p className="pixiv-lingo-unavailable">Translation unavailable</p>
      )}
      {pageCandidates.length > 0 ? (
        <ul className="pixiv-lingo-candidates">
          {pageCandidates.map((candidate) => (
            <li key={candidate.id}>
              <CandidateCard
                candidate={candidate}
                vote={votes[candidate.id]}
                locked={locked.has(candidate.id)}
                featured={candidate.id === shown?.id}
                viewer={viewer}
                message={
                  panelMessage?.targetId === candidate.id ? panelMessage : null
                }
                onVote={onVote}
                onDeleteCandidate={onDeleteCandidate}
                onRestrictUser={onRestrictUser}
              />
            </li>
          ))}
        </ul>
      ) : null}
      {pageCount > 1 ? (
        <div className="pixiv-lingo-pager">
          <button
            type="button"
            className="pl-button pl-button-secondary"
            disabled={currentPage === 1}
            onClick={() => {
              setPage(Math.max(1, currentPage - 1));
            }}
          >
            Previous
          </button>
          <p className="pixiv-lingo-pager-status" aria-live="polite">
            Page {currentPage} of {pageCount}
          </p>
          <button
            type="button"
            className="pl-button pl-button-secondary"
            disabled={currentPage === pageCount}
            onClick={() => {
              setPage(Math.min(pageCount, currentPage + 1));
            }}
          >
            Next
          </button>
        </div>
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
