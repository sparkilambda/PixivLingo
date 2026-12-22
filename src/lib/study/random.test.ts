import { describe, expect, it } from 'vitest';
import { shuffle } from './random';

describe('shuffle', () => {
  it('returns a permutation of the input', () => {
    const items = ['a', 'b', 'c', 'd'];
    const shuffled = shuffle(items, () => 0);

    expect(shuffled).toHaveLength(items.length);
    expect([...shuffled].sort()).toEqual([...items].sort());
    expect(items).toEqual(['a', 'b', 'c', 'd']);
  });
});
