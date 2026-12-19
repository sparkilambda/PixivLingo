import { describe, expect, it } from 'vitest';
import { wordListDistractors } from './distractors';

function seeded(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 2 ** 32;
  };
}

describe('wordListDistractors', () => {
  it('never copies an answer word, ignoring case', () => {
    const answer = ['Hello', 'Good', 'Morning'];
    const picked = wordListDistractors.pick(answer, 'en', 4, seeded(1));
    const blocked = new Set(answer.map((word) => word.toLocaleLowerCase()));

    expect(picked.length).toBeGreaterThan(0);
    for (const word of picked) {
      expect(blocked.has(word.toLocaleLowerCase())).toBe(false);
    }
  });

  it('returns no duplicate distractors', () => {
    const picked = wordListDistractors.pick(['weather'], 'en', 4, seeded(2));
    const keys = picked.map((word) => word.toLocaleLowerCase());

    expect(new Set(keys).size).toBe(keys.length);
  });

  it('returns an empty list for an unknown language', () => {
    expect(wordListDistractors.pick(['Hello'], 'ja', 4, seeded(3))).toEqual([]);
  });
});
