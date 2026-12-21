import { useState } from 'react';
import { LANGUAGES, type LanguageCode } from '../../lib/storage';
import {
  canDeleteCandidate,
  isOwnAuthor,
  type Viewer,
} from '../../lib/permissions';
import { bankDisplays, wordOrderGame } from '../../lib/study/wordOrder';
import { pickCandidate } from '../../lib/translation';
import type { TextRegion, TranslationCandidate } from '../../lib/types';
import type { Rect } from '../geometry';
import { ConfirmDelete } from './ConfirmDelete';

export type StudyPanelProps = {
  box: Rect;
  original: string;
  region?: Pick<TextRegion, 'id' | 'authorId'>;
  languages: readonly LanguageCode[];
  candidates: readonly TranslationCandidate[];
  viewer?: Viewer;
  moderationError?: string | null;
  onClose: () => void;
  onAddTranslation?: () => void;
  onDeleteRegion?: () => void;
  onDeleteCandidate?: (candidateId: string) => void;
};

const DEFAULT_VIEWER: Viewer = {
  userId: null,
  role: 'user',
  source: 'mock',
};

function languageLabel(code: string): string {
  return LANGUAGES.find((language) => language.code === code)?.label ?? code;
}

export function StudyPanel({
  box,
  original,
  region,
  languages,
  candidates,
  viewer = DEFAULT_VIEWER,
  moderationError = null,
  onClose,
  onAddTranslation,
  onDeleteRegion,
  onDeleteCandidate,
}: StudyPanelProps) {
  const translation = pickCandidate(candidates, languages);
  const ownCandidates = candidates.filter(
    (candidate) =>
      isOwnAuthor(candidate.authorId, viewer) &&
      canDeleteCandidate(candidate, viewer),
  );
  const [puzzle] = useState(() =>
    translation ? wordOrderGame.create({ original, translation }) : null,
  );
  const [placed, setPlaced] = useState<number[]>([]);
  const [result, setResult] = useState<'correct' | 'wrong' | null>(null);
  const [showAnswer, setShowAnswer] = useState(false);

  const width = 320;
  const left = Math.max(
    8,
    Math.min(box.x, (globalThis.innerWidth || width) - width - 8),
  );
  const top = Math.max(8, box.y + box.height);

  const remaining =
    puzzle?.bank
      .map((_, index) => index)
      .filter((index) => !placed.includes(index)) ?? [];
  const displays = puzzle ? bankDisplays(puzzle) : [];
  const showRegionDelete =
    Boolean(onDeleteRegion) &&
    Boolean(region) &&
    isOwnAuthor(region?.authorId, viewer) &&
    candidates.length === 0;

  const edit = (next: number[]) => {
    setPlaced(next);
    setResult(null);
    setShowAnswer(false);
  };

  return (
    <div
      className="pixiv-lingo-panel pixiv-lingo-study"
      role="dialog"
      aria-label="Word order game"
      style={{ left, top, width }}
    >
      <div className="pixiv-lingo-panel-header">
        <p className="pixiv-lingo-original">{original}</p>
        <span className="pixiv-lingo-panel-header-actions">
          {showRegionDelete && onDeleteRegion ? (
            <ConfirmDelete onConfirm={onDeleteRegion} />
          ) : null}
          <button type="button" aria-label="Close" onClick={onClose}>
            Close
          </button>
        </span>
      </div>
      {puzzle && translation ? (
        <>
          <span className="pixiv-lingo-language-tag">
            {languageLabel(translation.language)}
          </span>
          <div className="pixiv-lingo-answer" aria-label="Your sentence">
            {placed.map((bankIndex) => (
              <button
                key={bankIndex}
                type="button"
                className="pixiv-lingo-tile"
                onClick={() => {
                  edit(placed.filter((index) => index !== bankIndex));
                }}
              >
                {displays[bankIndex] ?? puzzle.bank[bankIndex]?.surface}
              </button>
            ))}
          </div>
          <div className="pixiv-lingo-bank" aria-label="Word bank">
            {remaining.map((bankIndex) => (
              <button
                key={bankIndex}
                type="button"
                className="pixiv-lingo-tile"
                onClick={() => {
                  edit([...placed, bankIndex]);
                }}
              >
                {puzzle.bank[bankIndex]?.surface}
              </button>
            ))}
          </div>
          <div className="pixiv-lingo-study-actions">
            <button
              type="button"
              disabled={placed.length === 0}
              onClick={() => {
                const checked = wordOrderGame.check(puzzle, placed);
                setResult(checked.correct ? 'correct' : 'wrong');
                setShowAnswer(checked.correct);
              }}
            >
              Check
            </button>
            <button
              type="button"
              onClick={() => {
                edit([]);
              }}
            >
              Clear
            </button>
            {result === 'wrong' ? (
              <button
                type="button"
                onClick={() => {
                  setShowAnswer(true);
                }}
              >
                Show answer
              </button>
            ) : null}
          </div>
          {result === 'correct' ? (
            <p className="pixiv-lingo-study-result is-correct">Correct</p>
          ) : null}
          {result === 'wrong' ? (
            <p className="pixiv-lingo-study-result is-wrong">Not quite</p>
          ) : null}
          {showAnswer ? (
            <p className="pixiv-lingo-study-answer">{puzzle.sentence}</p>
          ) : null}
        </>
      ) : (
        <p className="pixiv-lingo-unavailable">
          No translation to practice in your languages
        </p>
      )}
      {ownCandidates.length > 0 && onDeleteCandidate ? (
        <ul className="pixiv-lingo-own-candidates">
          {ownCandidates.map((candidate) => (
            <li key={candidate.id} data-candidate-id={candidate.id}>
              <span className="pixiv-lingo-language-tag">
                {languageLabel(candidate.language)}
              </span>
              <ConfirmDelete
                onConfirm={() => {
                  onDeleteCandidate(candidate.id);
                }}
              />
            </li>
          ))}
        </ul>
      ) : null}
      {moderationError ? (
        <p className="pixiv-lingo-vote-error">{moderationError}</p>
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
