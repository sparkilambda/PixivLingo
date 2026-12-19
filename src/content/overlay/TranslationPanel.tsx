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
  onClose: () => void;
  onVote: (candidateId: string, value: VoteValue | null) => void;
};

function languageLabel(code: string): string {
  return LANGUAGES.find((language) => language.code === code)?.label ?? code;
}

function VoteButtons({
  candidateId,
  vote,
  onVote,
}: {
  candidateId: string;
  vote: VoteValue | undefined;
  onVote: (candidateId: string, value: VoteValue | null) => void;
}) {
  return (
    <span className="pixiv-lingo-votes">
      <button
        type="button"
        aria-label="Upvote"
        aria-pressed={vote === 1}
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
        onClick={() => {
          onVote(candidateId, vote === -1 ? null : -1);
        }}
      >
        Down
      </button>
    </span>
  );
}

function CandidateRow({
  candidate,
  vote,
  onVote,
}: {
  candidate: TranslationCandidate;
  vote: VoteValue | undefined;
  onVote: (candidateId: string, value: VoteValue | null) => void;
}) {
  return (
    <li className="pixiv-lingo-candidate" data-candidate-id={candidate.id}>
      <span className="pixiv-lingo-language-tag">
        {languageLabel(candidate.language)}
      </span>
      <span className="pixiv-lingo-candidate-text">{candidate.text}</span>
      <span className="pixiv-lingo-candidate-meta">
        {candidate.authorId} · {candidate.score}
      </span>
      <VoteButtons candidateId={candidate.id} vote={vote} onVote={onVote} />
    </li>
  );
}

export function TranslationPanel({
  box,
  original,
  languages,
  candidates,
  votes,
  onClose,
  onVote,
}: TranslationPanelProps) {
  const shown = pickCandidate(candidates, languages);
  const others = orderOthers(candidates, languages, shown?.id ?? null);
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
        <div className="pixiv-lingo-shown" data-candidate-id={shown.id}>
          <p className="pixiv-lingo-shown-text">{shown.text}</p>
          <p className="pixiv-lingo-shown-meta">
            {languageLabel(shown.language)} · {shown.authorId} · {shown.score}
          </p>
          <VoteButtons
            candidateId={shown.id}
            vote={votes[shown.id]}
            onVote={onVote}
          />
        </div>
      ) : (
        <p className="pixiv-lingo-unavailable">Translation unavailable</p>
      )}
      {others.length > 0 ? (
        <ul className="pixiv-lingo-others">
          {others.map((candidate) => (
            <CandidateRow
              key={candidate.id}
              candidate={candidate}
              vote={votes[candidate.id]}
              onVote={onVote}
            />
          ))}
        </ul>
      ) : null}
    </div>
  );
}
