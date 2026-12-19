import type { DistractorPicker } from './types';
import { WORD_LISTS } from './wordlists';

function normalize(word: string): string {
  return word.toLocaleLowerCase();
}

function nearestLengthDistance(
  word: string,
  answer: readonly string[],
): number {
  if (answer.length === 0) {
    return word.length;
  }
  return Math.min(
    ...answer.map((entry) => Math.abs(word.length - entry.length)),
  );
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

/**
 * Same-language words that are not copies of the answer, ranked by how close
 * their length is to the nearest answer word. Ties follow `random`.
 */
export const wordListDistractors: DistractorPicker = {
  pick(answer, language, count, random) {
    const list = WORD_LISTS[language];
    if (!list || count <= 0) {
      return [];
    }

    const blocked = new Set(answer.map(normalize));
    const unique: string[] = [];
    const seen = new Set<string>();
    for (const word of list) {
      const key = normalize(word);
      if (blocked.has(key) || seen.has(key)) {
        continue;
      }
      seen.add(key);
      unique.push(word);
    }

    const ranked = shuffle(unique, random).sort(
      (left, right) =>
        nearestLengthDistance(left, answer) -
        nearestLengthDistance(right, answer),
    );

    return ranked.slice(0, count);
  },
};
