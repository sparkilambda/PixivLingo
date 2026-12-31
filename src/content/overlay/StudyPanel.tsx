import { useState } from 'react';
import { languageLabel } from '../../lib/languages';
import type { LanguageCode } from '../../lib/storage';
import { bankDisplays, wordOrderGame } from '../../lib/study/wordOrder';
import { pickCandidate } from '../../lib/translation';
import type { TranslationCandidate } from '../../lib/types';
import type { Rect } from '../geometry';
import { PanelShell } from './PanelShell';

export type StudyPanelProps = {
  box: Rect;
  original: string;
  languages: readonly LanguageCode[];
  candidates: readonly TranslationCandidate[];
  onClose: () => void;
  onAddTranslation?: () => void;
};

export function StudyPanel({
  box,
  original,
  languages,
  candidates,
  onClose,
  onAddTranslation,
}: StudyPanelProps) {
  const translation = pickCandidate(candidates, languages);
  const [puzzle] = useState(() =>
    translation ? wordOrderGame.create({ original, translation }) : null,
  );
  const [placed, setPlaced] = useState<number[]>([]);
  const [result, setResult] = useState<'correct' | 'wrong' | null>(null);
  const [showAnswer, setShowAnswer] = useState(false);

  const remaining =
    puzzle?.bank
      .map((_, index) => index)
      .filter((index) => !placed.includes(index)) ?? [];
  const displays = puzzle ? bankDisplays(puzzle) : [];

  const edit = (next: number[]) => {
    setPlaced(next);
    setResult(null);
    setShowAnswer(false);
  };

  return (
    <PanelShell
      box={box}
      minWidth={320}
      label="Word order game"
      className="popyomi-study"
    >
      <div className="popyomi-panel-header">
        <p className="popyomi-original">{original}</p>
        <button
          type="button"
          className="popyomi-button popyomi-button-ghost popyomi-button-icon"
          aria-label="Close"
          onClick={onClose}
        >
          ×
        </button>
      </div>
      {puzzle && translation ? (
        <>
          <span className="popyomi-language-tag popyomi-chip">
            {languageLabel(translation.language)}
          </span>
          <p className="popyomi-study-label">Your sentence</p>
          <div className="popyomi-answer" aria-label="Your sentence">
            {placed.length === 0 ? (
              <p className="popyomi-answer-placeholder">
                Tap words below to build the sentence
              </p>
            ) : (
              placed.map((bankIndex) => (
                <button
                  key={bankIndex}
                  type="button"
                  className="popyomi-tile is-placed"
                  onClick={() => {
                    edit(placed.filter((index) => index !== bankIndex));
                  }}
                >
                  {displays[bankIndex] ?? puzzle.bank[bankIndex]?.surface}
                </button>
              ))
            )}
          </div>
          <p className="popyomi-study-label">Word bank</p>
          <div className="popyomi-bank" aria-label="Word bank">
            {remaining.map((bankIndex) => (
              <button
                key={bankIndex}
                type="button"
                className="popyomi-tile"
                onClick={() => {
                  edit([...placed, bankIndex]);
                }}
              >
                {puzzle.bank[bankIndex]?.surface}
              </button>
            ))}
          </div>
          <div className="popyomi-study-actions">
            <button
              type="button"
              className="popyomi-button popyomi-button-primary"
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
              className="popyomi-button popyomi-button-secondary"
              onClick={() => {
                edit([]);
              }}
            >
              Clear
            </button>
            {result === 'wrong' ? (
              <button
                type="button"
                className="popyomi-button popyomi-button-secondary"
                onClick={() => {
                  setShowAnswer(true);
                }}
              >
                Show answer
              </button>
            ) : null}
          </div>
          {result === 'correct' ? (
            <p className="popyomi-study-result is-correct" aria-live="polite">
              Correct
            </p>
          ) : null}
          {result === 'wrong' ? (
            <p className="popyomi-study-result is-wrong" aria-live="polite">
              Not quite
            </p>
          ) : null}
          {showAnswer ? (
            <p className="popyomi-study-answer" aria-live="polite">
              {puzzle.sentence}
            </p>
          ) : null}
        </>
      ) : (
        <p className="popyomi-unavailable" aria-live="polite">
          No translation to practice in your languages
        </p>
      )}
      {onAddTranslation ? (
        <div className="popyomi-submit-actions popyomi-study-footer">
          <button
            type="button"
            className="popyomi-button popyomi-button-secondary"
            onClick={onAddTranslation}
          >
            Add translation
          </button>
        </div>
      ) : null}
    </PanelShell>
  );
}
