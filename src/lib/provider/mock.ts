import { fixturePosts, type FixturePost } from '../../fixtures/posts';
import type {
  SubmitResult,
  TextRegion,
  TranslationCandidate,
  TranslationDraft,
  UserKnowledge,
} from '../types';
import type { TranslationProvider } from './types';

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

/** Fixture-backed provider used until a remote backend exists. */
export class MockProvider implements TranslationProvider {
  private readonly posts: Map<string, FixturePost>;

  constructor(posts: readonly FixturePost[] = fixturePosts) {
    this.posts = new Map(posts.map((post) => [post.illustId, post]));
  }

  async getRegions(illustId: string): Promise<TextRegion[]> {
    const post = this.posts.get(illustId);
    if (!post) {
      return [];
    }

    return [...post.regions].sort(compareRegions).map(cloneRegion);
  }

  async getTranslations(
    illustId: string,
    regionId: string,
  ): Promise<TranslationCandidate[]> {
    const post = this.posts.get(illustId);
    if (!post) {
      return [];
    }

    const region = post.regions.find((entry) => entry.id === regionId);
    if (!region) {
      return [];
    }

    return post.candidates
      .filter((candidate) => candidate.regionId === regionId)
      .sort(compareCandidates)
      .map(cloneCandidate);
  }

  async submit(draft: TranslationDraft): Promise<SubmitResult> {
    if (draft.kind === 'translation') {
      return { regionId: draft.regionId };
    }
    return { regionId: 'mock-pending' };
  }

  async rate(candidateId: string, value: 1 | -1): Promise<void> {
    void candidateId;
    void value;
  }

  async getKnowledge(): Promise<UserKnowledge> {
    return { entries: [] };
  }
}
