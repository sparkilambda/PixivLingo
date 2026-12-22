import { describe, expect, it } from 'vitest';
import {
  isCurrentVote,
  nextVoteSeq,
  restorePendingVote,
  withoutPendingVote,
} from './votes';

describe('vote request sequence', () => {
  it('ignores a stale response after a later vote on the same candidate', () => {
    const first = nextVoteSeq({}, 'c1');
    const second = nextVoteSeq(first.voteSeq, 'c1');

    expect(isCurrentVote(second.voteSeq, 'c1', first.seq)).toBe(false);
    expect(isCurrentVote(second.voteSeq, 'c1', second.seq)).toBe(true);
  });

  it('clears a pending vote after success', () => {
    expect(withoutPendingVote({ c1: 1, c2: -1 }, 'c1')).toEqual({ c2: -1 });
  });

  it('rolls a failed vote back to the previous value', () => {
    expect(restorePendingVote({ c1: -1 }, 'c1', 1)).toEqual({ c1: 1 });
    expect(restorePendingVote({ c1: -1 }, 'c1', null)).toEqual({});
  });
});
