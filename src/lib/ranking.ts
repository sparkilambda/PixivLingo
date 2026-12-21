/** 95% Wilson interval. Same z Reddit uses for its "best" comment sort. */
export const WILSON_Z = 1.96;

export type RankedCandidate = {
  id: string;
  score: number;
  downvotes: number;
};

/**
 * Lower bound of the Wilson score interval for the upvote share.
 * `n = 0` scores 0 so an unvoted candidate does not outrank a voted one
 * on confidence alone.
 */
export function wilsonLowerBound(upvotes: number, downvotes: number): number {
  const up = Math.max(0, upvotes);
  const down = Math.max(0, downvotes);
  const n = up + down;
  if (n === 0) {
    return 0;
  }

  const z = WILSON_Z;
  const z2 = z * z;
  const p = up / n;
  const denominator = 1 + z2 / n;
  const centre = p + z2 / (2 * n);
  const margin = z * Math.sqrt((p * (1 - p) + z2 / (4 * n)) / n);
  return (centre - margin) / denominator;
}

export function scoreFromVotes(upvotes: number, downvotes: number): number {
  return wilsonLowerBound(upvotes, downvotes);
}

/**
 * Higher Wilson score first. Equal scores prefer fewer downvotes, then id.
 * Unvoted candidates all score 0, so a new translation ranks above one that
 * was downvoted.
 */
export function compareCandidates(
  a: RankedCandidate,
  b: RankedCandidate,
): number {
  if (a.score !== b.score) {
    return b.score - a.score;
  }
  if (a.downvotes !== b.downvotes) {
    return a.downvotes - b.downvotes;
  }
  return a.id.localeCompare(b.id);
}

export function rankCandidates<T extends RankedCandidate>(
  candidates: readonly T[],
): T[] {
  return [...candidates].sort(compareCandidates);
}
