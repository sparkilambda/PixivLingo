import { fixturePosts, type FixturePost } from '../../fixtures/posts';
import {
  getMockSubmissions,
  setMockSubmissions,
  type MockSubmissions,
} from '../storage';
import {
  SubmitError,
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

function compareCandidates(
  a: TranslationCandidate,
  b: TranslationCandidate,
): number {
  if (a.score !== b.score) {
    return b.score - a.score;
  }
  return a.id.localeCompare(b.id);
}

function nextId(prefix: string): string {
  return `${prefix}${crypto.randomUUID()}`;
}

/** Fixture-backed provider. Submissions persist in the injected store. */
export class MockProvider implements TranslationProvider {
  private readonly posts: Map<string, FixturePost>;
  private readonly store: SubmissionStore;

  constructor(
    posts: readonly FixturePost[] | undefined = fixturePosts,
    store: SubmissionStore = createMemorySubmissionStore(),
  ) {
    this.posts = new Map(
      (posts ?? fixturePosts).map((post) => [post.illustId, post]),
    );
    this.store = store;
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
    const fixture = this.posts.get(illustId)?.candidates ?? [];
    return [...fixture, ...stored.candidates]
      .filter((candidate) => candidate.regionId === regionId)
      .sort(compareCandidates)
      .map(cloneCandidate);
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
      };
      stored.regions.push(region);

      let candidateId: string | undefined;
      if (draft.translation) {
        const text = draft.translation.text.trim();
        const language = draft.translation.language.trim();
        if (!text || !language) {
          throw new SubmitError('invalid');
        }
        candidateId = nextId('mock-c-');
        stored.candidates.push({
          id: candidateId,
          regionId: region.id,
          language,
          text,
          score: 0,
          authorId: 'you',
        });
      }

      await this.store.save(stored);
      return candidateId
        ? { regionId: region.id, candidateId }
        : { regionId: region.id };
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
      score: 0,
      authorId: 'you',
    });
    await this.store.save(stored);
    return { regionId: draft.regionId, candidateId };
  }

  async rate(candidateId: string, value: 1 | -1): Promise<void> {
    void candidateId;
    void value;
  }

  async getKnowledge(): Promise<UserKnowledge> {
    return { entries: [] };
  }
}
