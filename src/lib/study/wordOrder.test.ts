import { describe, expect, it } from 'vitest';
import type { TranslationCandidate } from '../types';
import { bankDisplays, wordOrderGame, type WordOrderPuzzle } from './wordOrder';

function seeded(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 2 ** 32;
  };
}

function candidate(text: string, language = 'en'): TranslationCandidate {
  return {
    id: 'c1',
    regionId: 'r1',
    language,
    text,
    upvotes: 1,
    downvotes: 0,
    score: 0.2,
    authorId: 'author-a',
    authorName: 'author-a',
  };
}

function indexesFor(
  puzzle: WordOrderPuzzle,
  words: readonly string[],
): number[] {
  const remaining = puzzle.bank.map((token, index) => ({ token, index }));
  return words.map((word) => {
    const match = remaining.findIndex(
      (entry) =>
        entry.token.role === 'target' &&
        entry.token.surface.toLocaleLowerCase() === word.toLocaleLowerCase(),
    );
    if (match < 0) {
      throw new Error(`missing target ${word}`);
    }
    const [entry] = remaining.splice(match, 1);
    return entry!.index;
  });
}

describe('wordOrderGame', () => {
  it('accepts the answer words in order', () => {
    const puzzle = wordOrderGame.create(
      { original: 'こんにちは', translation: candidate('Good morning') },
      seeded(1),
    );
    expect(puzzle).not.toBeNull();

    const attempt = indexesFor(puzzle!, ['Good', 'morning']);
    expect(wordOrderGame.check(puzzle!, attempt)).toEqual({ correct: true });
  });

  it('rejects a wrong order, a partial answer, and a distractor', () => {
    const puzzle = wordOrderGame.create(
      { original: 'こんにちは', translation: candidate('Good morning') },
      seeded(1),
    );
    expect(puzzle).not.toBeNull();

    const right = indexesFor(puzzle!, ['Good', 'morning']);
    expect(wordOrderGame.check(puzzle!, [...right].reverse())).toEqual({
      correct: false,
    });
    expect(wordOrderGame.check(puzzle!, right.slice(0, 1))).toEqual({
      correct: false,
    });

    const distractor = puzzle!.bank.findIndex(
      (token) => token.role === 'distractor',
    );
    expect(distractor).toBeGreaterThanOrEqual(0);
    expect(wordOrderGame.check(puzzle!, [right[0]!, distractor])).toEqual({
      correct: false,
    });
  });

  it('lets either copy of a repeated word fill either slot', () => {
    const puzzle = wordOrderGame.create(
      {
        original: 'また',
        translation: candidate('the cat and the dog'),
      },
      seeded(4),
    );
    expect(puzzle).not.toBeNull();

    const theIndexes = puzzle!.bank
      .map((token, index) => ({ token, index }))
      .filter(
        (entry) =>
          entry.token.role === 'target' &&
          entry.token.surface.toLocaleLowerCase() === 'the',
      )
      .map((entry) => entry.index);
    expect(theIndexes).toHaveLength(2);

    const rest = indexesFor(puzzle!, ['cat', 'and', 'dog']);
    const first = [
      theIndexes[0]!,
      rest[0]!,
      rest[1]!,
      theIndexes[1]!,
      rest[2]!,
    ];
    const swapped = [
      theIndexes[1]!,
      rest[0]!,
      rest[1]!,
      theIndexes[0]!,
      rest[2]!,
    ];

    expect(wordOrderGame.check(puzzle!, first)).toEqual({ correct: true });
    expect(wordOrderGame.check(puzzle!, swapped)).toEqual({ correct: true });
  });

  it('returns null for an empty or punctuation-only translation', () => {
    expect(
      wordOrderGame.create(
        { original: 'あ', translation: candidate('') },
        seeded(1),
      ),
    ).toBeNull();
    expect(
      wordOrderGame.create(
        { original: 'あ', translation: candidate('...!?') },
        seeded(1),
      ),
    ).toBeNull();
  });

  it('returns null when the translation has fewer than two words', () => {
    expect(
      wordOrderGame.create(
        { original: 'こんにちは', translation: candidate('Hello') },
        seeded(1),
      ),
    ).toBeNull();
  });

  it('builds a puzzle from a Chinese translation', () => {
    const puzzle = wordOrderGame.create(
      { original: 'こんにちは', translation: candidate('你好世界', 'zh') },
      seeded(1),
    );
    expect(puzzle).not.toBeNull();
    expect(puzzle!.answer.length).toBeGreaterThan(1);
  });

  it('builds the same bank for the same seed', () => {
    const input = {
      original: 'おはよう',
      translation: candidate('Good morning, the weather is nice today'),
    };

    expect(wordOrderGame.create(input, seeded(9))).toEqual(
      wordOrderGame.create(input, seeded(9)),
    );
  });

  it('keeps punctuation on answer displays and off the bank labels', () => {
    const puzzle = wordOrderGame.create(
      {
        original: 'おはよう',
        translation: candidate('Good morning, the weather is nice today'),
      },
      seeded(9),
    );
    expect(puzzle).not.toBeNull();

    const displays = bankDisplays(puzzle!);
    const morning = puzzle!.bank.findIndex(
      (token) => token.role === 'target' && token.surface === 'morning',
    );
    expect(puzzle!.bank[morning]?.surface).toBe('morning');
    expect(displays[morning]).toBe('morning,');
    expect(
      puzzle!.bank.every(
        (token) => !/[^\p{L}\p{M}\p{N}'’-]/u.test(token.surface),
      ),
    ).toBe(true);
  });

  it('still makes a playable puzzle for an unknown language', () => {
    const puzzle = wordOrderGame.create(
      {
        original: 'こんにちは',
        translation: candidate('Bonjour tout le monde', 'fr'),
      },
      seeded(5),
    );

    expect(puzzle).not.toBeNull();
    expect(puzzle!.answer).toEqual(['Bonjour', 'tout', 'le', 'monde']);
    expect(puzzle!.bank.every((token) => token.role === 'target')).toBe(true);
    expect(puzzle!.bank).toHaveLength(puzzle!.answer.length);
  });
});
