import { sendRate } from '../../lib/messages/client';
import type { VoteValue } from '../../lib/storage';
import { rateErrorMessage } from '../messages';
import { lockedCandidateIds, omitKey, withValue } from '../state';
import {
  applyVoteCounts,
  isCurrentVote,
  nextVoteSeq,
  restorePendingVote,
} from '../votes';
import { stillOnPage, type StateStore } from './load';

export async function applyVote(
  store: StateStore,
  candidateId: string,
  value: VoteValue | null,
): Promise<void> {
  const state = store.get();
  if (lockedCandidateIds(state).includes(candidateId)) {
    return;
  }

  let regionId: string | null = null;
  let previous: VoteValue | null | undefined;
  let translations = state.translations;
  for (const [id, candidates] of Object.entries(state.translations)) {
    const match = candidates?.find((candidate) => candidate.id === candidateId);
    if (match) {
      regionId = id;
      previous =
        state.pendingVotes[candidateId] !== undefined
          ? state.pendingVotes[candidateId]
          : (match.myVote ?? null);
      translations = {
        ...state.translations,
        [id]: candidates?.map((candidate) =>
          candidate.id === candidateId
            ? applyVoteCounts(candidate, previous ?? null, value)
            : candidate,
        ),
      };
      break;
    }
  }

  const pendingVotes = { ...state.pendingVotes, [candidateId]: value };
  const nextSeq = nextVoteSeq(state.voteSeq, candidateId);
  store.set({
    ...state,
    translations,
    pendingVotes,
    voteSeq: nextSeq.voteSeq,
    panelMessage: null,
  });

  const page = store.get().pageGeneration;
  const illustId = store.get().currentIllustId;
  const response = await sendRate(candidateId, value);
  const current = store.get();
  if (!illustId || !stillOnPage(current, illustId, page)) {
    return;
  }
  if (!isCurrentVote(current.voteSeq, candidateId, nextSeq.seq)) {
    return;
  }
  if (!response.ok) {
    const rolledVotes = restorePendingVote(
      current.pendingVotes,
      candidateId,
      previous,
    );
    let rolledTranslations = current.translations;
    if (regionId && rolledTranslations[regionId]) {
      rolledTranslations = {
        ...rolledTranslations,
        [regionId]: rolledTranslations[regionId]?.map((candidate) =>
          candidate.id === candidateId
            ? applyVoteCounts(candidate, value, previous ?? null)
            : candidate,
        ),
      };
    }
    store.set({
      ...current,
      pendingVotes: rolledVotes,
      translations: rolledTranslations,
      panelMessage: {
        targetId: candidateId,
        tone: 'error',
        text: rateErrorMessage(response.error),
      },
    });
    return;
  }

  store.set({
    ...current,
    pendingVotes: omitKey(current.pendingVotes, candidateId),
    staleRegions: regionId
      ? withValue(current.staleRegions, regionId)
      : current.staleRegions,
    panelMessage: response.value.counted
      ? current.panelMessage
      : {
          targetId: candidateId,
          tone: 'notice',
          text: 'Your vote will count once your account is 3 days old.',
        },
  });
}
