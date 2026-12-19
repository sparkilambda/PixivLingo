import type { TranslationCandidate } from '../types';

/** Splits a sentence into the words a minigame can place. */
export interface Tokenizer {
  tokenize(text: string, language: string): string[];
}

/** Chooses extra words that look like the answer without copying it. */
export interface DistractorPicker {
  pick(
    answer: readonly string[],
    language: string,
    count: number,
    random: () => number,
  ): string[];
}

export type MinigameInput = {
  original: string;
  translation: TranslationCandidate;
};

export type CheckResult = {
  correct: boolean;
};

/** One study game. Another game can implement this later. */
export interface Minigame<Puzzle, Attempt> {
  readonly id: string;
  create(input: MinigameInput, random?: () => number): Puzzle | null;
  check(puzzle: Puzzle, attempt: Attempt): CheckResult;
}
