import {
  LANGUAGES,
  type LanguageCode,
  type VoteValue,
  type Votes,
} from '../../lib/storage';
import { orderOthers, pickCandidate } from '../../lib/translation';
import type { TranslationCandidate } from '../../lib/types';
import type { Rect } from '../geometry';

export type TranslationPanelProps = {
  box: Rect;
  original: string;
  languages: readonly LanguageCode[];
  candidates: readonly TranslationCandidate[];
  votes: Votes;
  lockedCandidateIds?: readonly string[];
  voteError?: string | null;
  voteNotice?: string | null;
  onClose: () => void;
  onVote: (candidateId: string, value: VoteValue | null) => void;
  onAddTranslation?: () => void;
};

function languageLabel(code: string): string {
  return LANGUAGES.find((language) => language.code === code)?.label ?? code;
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

function CandidateCard({
  candidate,
  vote,
  locked,
  featured,
  onVote,
}: {
  candidate: TranslationCandidate;
  vote: VoteValue | undefined;
  locked: boolean;
  featured: boolean;
  onVote: (candidateId: string, value: VoteValue | null) => void;
}) {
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
        <span className="pixiv-lingo-language-tag">
          {languageLabel(candidate.language)}
        </span>
        <p className="pixiv-lingo-candidate-text">{candidate.text}</p>
        <p className="pixiv-lingo-candidate-meta">
          {candidate.authorId} · +{candidate.upvotes} −{candidate.downvotes}
        </p>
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
  languages,
  candidates,
  votes,
  lockedCandidateIds = [],
  voteError = null,
  voteNotice = null,
  onClose,
  onVote,
  onAddTranslation,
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

  return (
    <div
      className="pixiv-lingo-panel"
      role="dialog"
      aria-label="Translation details"
      style={{ left, top, width }}
    >
      <div className="pixiv-lingo-panel-header">
        <p className="pixiv-lingo-original">{original}</p>
        <button type="button" aria-label="Close" onClick={onClose}>
          Close
        </button>
      </div>
      {shown ? (
        <CandidateCard
          candidate={shown}
          vote={votes[shown.id]}
          locked={locked.has(shown.id)}
          featured
          onVote={onVote}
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
                onVote={onVote}
              />
            </li>
          ))}
        </ul>
      ) : null}
      {voteError ? <p className="pixiv-lingo-vote-error">{voteError}</p> : null}
      {voteNotice ? (
        <p className="pixiv-lingo-vote-notice">{voteNotice}</p>
      ) : null}
      {onAddTranslation ? (
        <div className="pixiv-lingo-submit-actions">
          <button type="button" onClick={onAddTranslation}>
            Add translation
          </button>
        </div>
      ) : null}
    </div>
  );
}
