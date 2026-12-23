import { useEffect, useRef, useState } from 'react';
import { languageLabel } from '../../lib/languages';
import type { LanguageCode, VoteValue, Votes } from '../../lib/storage';
import {
  canDeleteCandidate,
  canDeleteRegion,
  canEditRegion,
  canModerate,
  type Viewer,
} from '../../lib/permissions';
import { orderOthers, pickCandidate } from '../../lib/translation';
import type { TextRegion, TranslationCandidate } from '../../lib/types';
import type { Rect } from '../geometry';
import { ConfirmDelete } from './ConfirmDelete';
import { bindOverlayKeyboardIsolation } from './keyboard';
import { PanelShell } from './PanelShell';

export type PanelMessage = {
  targetId: string;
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
  onEditRegion?: (original: string) => void;
  onDeleteCandidate?: (candidateId: string) => void;
  onOpenProfile?: (userId: string) => void;
};

const DEFAULT_VIEWER: Viewer = {
  userId: null,
  role: 'user',
  source: 'mock',
};

const PAGE_SIZE = 3;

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

function CardMessage({ message }: { message: PanelMessage }) {
  return (
    <p
      className={
        message.tone === 'error'
          ? 'pixiv-lingo-card-message is-error'
          : 'pixiv-lingo-card-message is-notice'
      }
      aria-live="polite"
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
  onOpenProfile,
}: {
  candidate: TranslationCandidate;
  vote: VoteValue | undefined;
  locked: boolean;
  featured: boolean;
  viewer: Viewer;
  message: PanelMessage | null;
  onVote: (candidateId: string, value: VoteValue | null) => void;
  onDeleteCandidate?: (candidateId: string) => void;
  onOpenProfile?: (userId: string) => void;
}) {
  const showDelete =
    Boolean(onDeleteCandidate) && canDeleteCandidate(candidate, viewer);
  const showProfile = Boolean(onOpenProfile) && canModerate(viewer);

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
        {showProfile && onOpenProfile ? (
          <p className="pixiv-lingo-candidate-meta">
            <button
              type="button"
              className="pixiv-lingo-author-link"
              aria-label={`Open profile of ${candidate.authorName}`}
              onClick={() => {
                onOpenProfile(candidate.authorId);
              }}
            >
              {candidate.authorName}
            </button>
          </p>
        ) : (
          <p className="pixiv-lingo-candidate-meta">{candidate.authorName}</p>
        )}
      </div>
      <div className="pixiv-lingo-candidate-footer">
        <VoteButtons
          candidate={candidate}
          vote={vote}
          locked={locked}
          onVote={onVote}
        />
        {showDelete ? (
          <span className="pixiv-lingo-candidate-actions">
            {onDeleteCandidate ? (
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
  onEditRegion,
  onDeleteCandidate,
  onOpenProfile,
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
  const showRegionDelete =
    Boolean(onDeleteRegion) &&
    Boolean(region) &&
    canDeleteRegion(region ?? {}, candidates, viewer);
  const showRegionEdit =
    Boolean(onEditRegion) && Boolean(region) && canEditRegion(viewer);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(original);
  const editFormRef = useRef<HTMLFormElement>(null);
  const trimmedDraft = draft.trim();
  const canSave = trimmedDraft.length > 0 && trimmedDraft !== original.trim();

  useEffect(() => {
    const form = editFormRef.current;
    if (!form) {
      return;
    }
    return bindOverlayKeyboardIsolation(form);
  }, [editing]);

  const cancelEdit = () => {
    setEditing(false);
    setDraft(original);
  };

  return (
    <PanelShell box={box} width={280} label="Translation details">
      <div
        className="pixiv-lingo-panel-header"
        onKeyDown={(event) => {
          if (editing && event.key === 'Escape') {
            event.stopPropagation();
            cancelEdit();
          }
        }}
      >
        {editing ? (
          <form
            ref={editFormRef}
            className="pixiv-lingo-edit-original"
            onSubmit={(event) => {
              event.preventDefault();
              if (!canSave || !onEditRegion) {
                return;
              }
              onEditRegion(trimmedDraft);
              setEditing(false);
            }}
          >
            <textarea
              className="pl-input"
              aria-label="Original text"
              rows={3}
              value={draft}
              onChange={(event) => {
                setDraft(event.target.value);
              }}
            />
            <div className="pixiv-lingo-edit-actions">
              <button
                type="submit"
                className="pl-button pl-button-primary"
                disabled={!canSave}
              >
                Save
              </button>
              <button
                type="button"
                className="pl-button pl-button-secondary"
                onClick={cancelEdit}
              >
                Cancel
              </button>
            </div>
          </form>
        ) : (
          <p className="pixiv-lingo-original">{original}</p>
        )}
        <button
          type="button"
          className="pl-button pl-button-ghost pl-button-icon"
          aria-label="Close"
          onClick={onClose}
        >
          ×
        </button>
      </div>
      {(showRegionEdit && !editing) || (showRegionDelete && onDeleteRegion) ? (
        <div className="pixiv-lingo-region-actions">
          {showRegionEdit && !editing ? (
            <button
              type="button"
              className="pl-button pl-button-secondary"
              onClick={() => {
                setDraft(original);
                setEditing(true);
              }}
            >
              Edit
            </button>
          ) : null}
          {showRegionDelete && onDeleteRegion ? (
            <ConfirmDelete onConfirm={onDeleteRegion} />
          ) : null}
        </div>
      ) : null}
      {panelMessage?.targetId === 'region' ? (
        <CardMessage message={panelMessage} />
      ) : null}
      {shown ? null : (
        <p className="pixiv-lingo-unavailable" aria-live="polite">
          Translation unavailable
        </p>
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
                onOpenProfile={onOpenProfile}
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
    </PanelShell>
  );
}
