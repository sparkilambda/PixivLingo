import { fixturePosts, type FixturePost } from '../../fixtures/posts';
import { rankCandidates, wilsonLowerBound } from '../ranking';
import {
  getMockSubmissions,
  getVotes,
  setMockSubmissions,
  setVotes,
  type MockSubmissions,
  type Votes,
} from '../storage';
import {
  ModerationError,
  RateError,
  SubmitError,
  type RateResult,
  type RestrictionKind,
  type SubmitResult,
  type TextRegion,
  type TranslationCandidate,
  type TranslationDraft,
  type UserKnowledge,
} from '../types';
import type { TranslationProvider } from './types';

export type SubmissionStore = {
  load(): Promise<MockSubmissions>;
  save(value: MockSubmissions): Promise<void>;
};

export type VoteStore = {
  load(): Promise<Votes>;
  save(value: Votes): Promise<void>;
};

export function createMemorySubmissionStore(
  initial: MockSubmissions = { regions: [], candidates: [] },
): SubmissionStore {
  let current: MockSubmissions = {
    regions: initial.regions.map((region) => ({
      ...region,
      box: { ...region.box },
    })),
    candidates: initial.candidates.map((candidate) => ({ ...candidate })),
  };

  return {
    async load() {
      return {
        regions: current.regions.map((region) => ({
          ...region,
          box: { ...region.box },
        })),
        candidates: current.candidates.map((candidate) => ({ ...candidate })),
      };
    },
    async save(value) {
      current = {
        regions: value.regions.map((region) => ({
          ...region,
          box: { ...region.box },
        })),
        candidates: value.candidates.map((candidate) => ({ ...candidate })),
      };
    },
  };
}

export function createStorageSubmissionStore(): SubmissionStore {
  return {
    load: getMockSubmissions,
    save: setMockSubmissions,
  };
}

export function createMemoryVoteStore(initial: Votes = {}): VoteStore {
  let current: Votes = { ...initial };
  return {
    async load() {
      return { ...current };
    },
    async save(value) {
      current = { ...value };
    },
  };
}

export function createStorageVoteStore(): VoteStore {
  return {
    load: getVotes,
    save: setVotes,
  };
}

function cloneRegion(region: TextRegion): TextRegion {
  return { ...region, box: { ...region.box } };
}

function cloneCandidate(candidate: TranslationCandidate): TranslationCandidate {
  return { ...candidate };
}

function compareRegions(a: TextRegion, b: TextRegion): number {
  if (a.pageIndex !== b.pageIndex) {
    return a.pageIndex - b.pageIndex;
  }
  return a.id.localeCompare(b.id);
}

function nextId(prefix: string): string {
  return `${prefix}${crypto.randomUUID()}`;
}

function applyVote(
  candidate: TranslationCandidate,
  vote: 1 | -1 | undefined,
): TranslationCandidate {
  const myVote = vote ?? null;
  let upvotes = candidate.upvotes;
  let downvotes = candidate.downvotes;
  if (candidate.authorId !== 'you') {
    if (myVote === 1) {
      upvotes += 1;
    } else if (myVote === -1) {
      downvotes += 1;
    }
  }

  return {
    ...candidate,
    upvotes,
    downvotes,
    score: wilsonLowerBound(upvotes, downvotes),
    myVote,
  };
}

/** Fixture-backed provider. Submissions and votes persist in the injected stores. */
export class MockProvider implements TranslationProvider {
  private readonly posts: Map<string, FixturePost>;
  private readonly store: SubmissionStore;
  private readonly votes: VoteStore;

  constructor(
    posts: readonly FixturePost[] | undefined = fixturePosts,
    store: SubmissionStore = createMemorySubmissionStore(),
    votes: VoteStore = createMemoryVoteStore(),
  ) {
    this.posts = new Map(
      (posts ?? fixturePosts).map((post) => [post.illustId, post]),
    );
    this.store = store;
    this.votes = votes;
  }

  async getRegions(illustId: string): Promise<TextRegion[]> {
    const stored = await this.store.load();
    const fixture = this.posts.get(illustId)?.regions ?? [];
    const extra = stored.regions.filter(
      (region) => region.illustId === illustId,
    );
    return [...fixture, ...extra].sort(compareRegions).map(cloneRegion);
  }

  async getTranslations(
    illustId: string,
    regionId: string,
  ): Promise<TranslationCandidate[]> {
    const regions = await this.getRegions(illustId);
    if (!regions.some((region) => region.id === regionId)) {
      return [];
    }

    const stored = await this.store.load();
    const votes = await this.votes.load();
    const fixture = this.posts.get(illustId)?.candidates ?? [];
    return rankCandidates(
      [...fixture, ...stored.candidates]
        .filter((candidate) => candidate.regionId === regionId)
        .map((candidate) => applyVote(candidate, votes[candidate.id])),
    ).map(cloneCandidate);
  }

  async submit(draft: TranslationDraft): Promise<SubmitResult> {
    const stored = await this.store.load();

    if (draft.kind === 'region') {
      const original = draft.original.trim();
      if (!original) {
        throw new SubmitError('invalid');
      }

      const region: TextRegion = {
        id: nextId('mock-r-'),
        illustId: draft.illustId,
        pageIndex: draft.pageIndex,
        box: { ...draft.box },
        original,
        authorId: 'you',
      };
      stored.regions.push(region);
      await this.store.save(stored);
      return { regionId: region.id };
    }

    const regions = await this.getRegions(draft.illustId);
    if (!regions.some((region) => region.id === draft.regionId)) {
      throw new SubmitError('not_found');
    }

    const text = draft.text.trim();
    const language = draft.language.trim();
    if (!text || !language) {
      throw new SubmitError('invalid');
    }

    const candidateId = nextId('mock-c-');
    stored.candidates.push({
      id: candidateId,
      regionId: draft.regionId,
      language,
      text,
      upvotes: 0,
      downvotes: 0,
      score: 0,
      authorId: 'you',
    });
    await this.store.save(stored);
    return { regionId: draft.regionId, candidateId };
  }

  async rate(candidateId: string, value: 1 | -1 | null): Promise<RateResult> {
    const candidate = await this.findCandidate(candidateId);
    if (!candidate) {
      throw new RateError('not_found');
    }
    if (candidate.authorId === 'you') {
      throw new RateError('own_candidate');
    }

    const votes = await this.votes.load();
    if (value === null) {
      delete votes[candidateId];
    } else {
      votes[candidateId] = value;
    }
    await this.votes.save(votes);
    return { counted: true };
  }

  private async findCandidate(
    candidateId: string,
  ): Promise<TranslationCandidate | null> {
    for (const post of this.posts.values()) {
      const match = post.candidates.find(
        (candidate) => candidate.id === candidateId,
      );
      if (match) {
        return match;
      }
    }

    const stored = await this.store.load();
    return (
      stored.candidates.find((candidate) => candidate.id === candidateId) ??
      null
    );
  }

  async deleteRegion(illustId: string, regionId: string): Promise<void> {
    const stored = await this.store.load();
    const storedRegion = stored.regions.find(
      (region) => region.id === regionId && region.illustId === illustId,
    );
    if (storedRegion) {
      if (storedRegion.authorId !== 'you') {
        throw new ModerationError('forbidden');
      }
      const remaining = await this.getTranslations(illustId, regionId);
      if (remaining.length > 0) {
        throw new ModerationError('has_translations');
      }
      stored.regions = stored.regions.filter(
        (region) => region.id !== regionId,
      );
      stored.candidates = stored.candidates.filter(
        (candidate) => candidate.regionId !== regionId,
      );
      await this.store.save(stored);
      return;
    }

    const fixture = this.posts
      .get(illustId)
      ?.regions.find((region) => region.id === regionId);
    if (!fixture) {
      throw new ModerationError('not_found');
    }
    throw new ModerationError('forbidden');
  }

  async deleteCandidate(candidateId: string): Promise<void> {
    const stored = await this.store.load();
    const storedCandidate = stored.candidates.find(
      (candidate) => candidate.id === candidateId,
    );
    if (storedCandidate) {
      if (storedCandidate.authorId !== 'you') {
        throw new ModerationError('forbidden');
      }
      stored.candidates = stored.candidates.filter(
        (candidate) => candidate.id !== candidateId,
      );
      await this.store.save(stored);
      return;
    }

    for (const post of this.posts.values()) {
      if (post.candidates.some((candidate) => candidate.id === candidateId)) {
        throw new ModerationError('forbidden');
      }
    }
    throw new ModerationError('not_found');
  }

  async restrictUser(
    userId: string,
    kind: RestrictionKind | null,
  ): Promise<void> {
    void userId;
    void kind;
    throw new ModerationError('unsupported');
  }

  async getKnowledge(): Promise<UserKnowledge> {
    return { entries: [] };
  }
}
