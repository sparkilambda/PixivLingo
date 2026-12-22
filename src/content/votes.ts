import type { VoteValue, Votes } from '../lib/storage';
import type { TranslationCandidate } from '../lib/types';

export function votesFromCandidates(
  translations: Record<string, TranslationCandidate[] | undefined>,
  pendingVotes: Record<string, VoteValue | null>,
): Votes {
  const votes: Votes = {};
  for (const candidates of Object.values(translations)) {
    for (const candidate of candidates ?? []) {
      const pending = pendingVotes[candidate.id];
      const value = pending !== undefined ? pending : candidate.myVote;
      if (value === 1 || value === -1) {
        votes[candidate.id] = value;
      }
    }
  }
  for (const [candidateId, value] of Object.entries(pendingVotes)) {
    if (value === 1 || value === -1) {
      votes[candidateId] = value;
    } else {
      delete votes[candidateId];
    }
  }
  return votes;
}

export function applyVoteCounts(
  candidate: TranslationCandidate,
  previous: VoteValue | null | undefined,
  next: VoteValue | null,
): TranslationCandidate {
  let upvotes = candidate.upvotes;
  let downvotes = candidate.downvotes;
  if (previous === 1) {
    upvotes = Math.max(0, upvotes - 1);
  } else if (previous === -1) {
    downvotes = Math.max(0, downvotes - 1);
  }
  if (next === 1) {
    upvotes += 1;
  } else if (next === -1) {
    downvotes += 1;
  }
  return { ...candidate, upvotes, downvotes, myVote: next };
}

export function nextVoteSeq(
  voteSeq: Record<string, number>,
  candidateId: string,
): { voteSeq: Record<string, number>; seq: number } {
  const seq = (voteSeq[candidateId] ?? 0) + 1;
  return { voteSeq: { ...voteSeq, [candidateId]: seq }, seq };
}

export function isCurrentVote(
  voteSeq: Record<string, number>,
  candidateId: string,
  seq: number,
): boolean {
  return voteSeq[candidateId] === seq;
}

export function withoutPendingVote(
  pendingVotes: Record<string, VoteValue | null>,
  candidateId: string,
): Record<string, VoteValue | null> {
  if (!(candidateId in pendingVotes)) {
    return pendingVotes;
  }
  const next = { ...pendingVotes };
  delete next[candidateId];
  return next;
}

export function restorePendingVote(
  pendingVotes: Record<string, VoteValue | null>,
  candidateId: string,
  previous: VoteValue | null | undefined,
): Record<string, VoteValue | null> {
  const next = { ...pendingVotes };
  if (previous === 1 || previous === -1) {
    next[candidateId] = previous;
  } else {
    delete next[candidateId];
  }
  return next;
}
