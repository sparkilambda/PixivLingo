import { describe, expect, it } from 'vitest';
import { compareCandidates, rankCandidates, wilsonLowerBound } from './ranking';

function ranked(
  id: string,
  upvotes: number,
  downvotes: number,
): { id: string; score: number; downvotes: number } {
  return {
    id,
    score: wilsonLowerBound(upvotes, downvotes),
    downvotes,
  };
}

describe('wilsonLowerBound', () => {
  it('scores an unvoted candidate as 0', () => {
    expect(wilsonLowerBound(0, 0)).toBe(0);
  });

  it('keeps a single upvote well below a well-voted candidate', () => {
    expect(wilsonLowerBound(1, 0)).toBeCloseTo(0.21, 2);
    expect(wilsonLowerBound(40, 5)).toBeCloseTo(0.77, 2);
    expect(wilsonLowerBound(1, 0)).toBeLessThan(wilsonLowerBound(40, 5));
  });

  it('scores a downvoted candidate at 0', () => {
    expect(wilsonLowerBound(0, 1)).toBe(0);
  });
});

describe('rankCandidates', () => {
  it('ranks a candidate with many good votes above one with a single upvote', () => {
    expect(
      rankCandidates([ranked('few', 1, 0), ranked('many', 40, 5)]).map(
        (candidate) => candidate.id,
      ),
    ).toEqual(['many', 'few']);
  });

  it('breaks a score tie by fewer downvotes, then id', () => {
    const unvoted = ranked('b-unvoted', 0, 0);
    const downvoted = ranked('a-downvoted', 0, 1);
    expect(unvoted.score).toBe(downvoted.score);
    expect(compareCandidates(unvoted, downvoted)).toBeLessThan(0);

    const left = ranked('tie-a', 6, 0);
    const right = ranked('tie-b', 6, 0);
    expect(left.score).toBe(right.score);
    expect(
      rankCandidates([right, left]).map((candidate) => candidate.id),
    ).toEqual(['tie-a', 'tie-b']);
  });

  it('reorders after a vote changes from up to down', () => {
    const before = rankCandidates([
      ranked('alpha', 5, 0),
      ranked('beta', 4, 0),
    ]);
    expect(before.map((candidate) => candidate.id)).toEqual(['alpha', 'beta']);

    const after = rankCandidates([ranked('alpha', 4, 1), ranked('beta', 4, 0)]);
    expect(after.map((candidate) => candidate.id)).toEqual(['beta', 'alpha']);
  });
});
