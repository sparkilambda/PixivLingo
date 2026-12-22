import type { Token } from '../types';
import { wordListDistractors } from './distractors';
import { annotateWords, wordTokenizer } from './tokenizer';
import type { CheckResult, Minigame, MinigameInput } from './types';

export type WordOrderPuzzle = {
  language: string;
  sentence: string;
  answer: string[];
  bank: Token[];
};

/** Bank labels: words only. Answer labels: target words keep their punctuation. */
export function bankDisplays(puzzle: WordOrderPuzzle): string[] {
  const unused = annotateWords(puzzle.sentence, puzzle.language).map(
    (entry) => ({
      entry,
      used: false,
    }),
  );

  return puzzle.bank.map((token) => {
    if (token.role !== 'target') {
      return token.surface;
    }
    const match = unused.find(
      (item) => !item.used && item.entry.surface === token.surface,
    );
    if (!match) {
      return token.surface;
    }
    match.used = true;
    return match.entry.display;
  });
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function shuffle<T>(items: readonly T[], random: () => number): T[] {
  const next = [...items];
  for (let index = next.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(random() * (index + 1));
    const current = next[index]!;
    next[index] = next[swap]!;
    next[swap] = current;
  }
  return next;
}

function normalize(word: string): string {
  return word.toLocaleLowerCase();
}

export const wordOrderGame: Minigame<WordOrderPuzzle, number[]> = {
  id: 'word-order',

  create(input: MinigameInput, random: () => number = Math.random) {
    const language = input.translation.language;
    const answer = wordTokenizer.tokenize(input.translation.text, language);
    if (answer.length < 2) {
      return null;
    }

    const distractorCount = clamp(answer.length, 2, 4);
    const distractors = wordListDistractors.pick(
      answer,
      language,
      distractorCount,
      random,
    );
    const bank = shuffle(
      [
        ...answer.map((surface) => ({ surface, role: 'target' as const })),
        ...distractors.map((surface) => ({
          surface,
          role: 'distractor' as const,
        })),
      ],
      random,
    );

    return {
      language,
      sentence: input.translation.text,
      answer,
      bank,
    };
  },

  check(puzzle: WordOrderPuzzle, attempt: number[]): CheckResult {
    if (attempt.length !== puzzle.answer.length) {
      return { correct: false };
    }

    const used = new Set<number>();
    for (let index = 0; index < attempt.length; index += 1) {
      const bankIndex = attempt[index]!;
      if (
        used.has(bankIndex) ||
        bankIndex < 0 ||
        bankIndex >= puzzle.bank.length
      ) {
        return { correct: false };
      }
      used.add(bankIndex);
      const token = puzzle.bank[bankIndex]!;
      if (normalize(token.surface) !== normalize(puzzle.answer[index]!)) {
        return { correct: false };
      }
    }

    return { correct: true };
  },
};
