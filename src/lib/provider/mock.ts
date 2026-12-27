import { fixturePosts, type FixturePost } from '../../fixtures/posts';
import type { LanguageCode } from '../languages';
import { rankCandidates, wilsonLowerBound } from '../ranking';
import { parseDisplayNameInput } from '../display-name';
import {
  getMockDisplayName,
  getMockReports,
  getMockRequests,
  getMockSubmissions,
  getVotes,
  setMockDisplayName,
  setMockReports,
  setMockRequests,
  setMockSubmissions,
  setVotes,
  type MockReport,
  type MockRequests,
  type MockSubmissions,
  type Votes,
} from '../storage';
import { MOCK_AUTHOR_ID } from '../permissions';
import type {
  ProfileActivity,
  RegionChanges,
  ReportAction,
  ReportDraft,
  RestrictionKind,
  TextRegion,
  TranslationCandidate,
  TranslationDraft,
  TranslationPreview,
  TranslationRequests,
  UserKnowledge,
} from '../types';
import {
  PROFILE_ACTIVITY_LIMIT,
  REPORT_NOTE_MAX,
  REPORT_REASONS,
} from '../types';
import { oneOf, parseBoxInRange } from '../guards';
import type {
  CreateReportResponse,
  DisplayNameResponse,
  ModerationLogResponse,
  ModerationResponse,
  ProfileResponse,
  RateResponse,
  ReadResult,
  ReportPageResponse,
  RequestResponse,
  RequestsResponse,
  ResolveReportResponse,
  SubmitResponse,
  TranslationProvider,
} from './types';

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
    load() {
      return Promise.resolve({
        regions: current.regions.map((region) => ({
          ...region,
          box: { ...region.box },
        })),
        candidates: current.candidates.map((candidate) => ({ ...candidate })),
      });
    },
    save(value) {
      current = {
        regions: value.regions.map((region) => ({
          ...region,
          box: { ...region.box },
        })),
        candidates: value.candidates.map((candidate) => ({ ...candidate })),
      };
      return Promise.resolve();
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
    load() {
      return Promise.resolve({ ...current });
    },
    save(value) {
      current = { ...value };
      return Promise.resolve();
    },
  };
}

export function createStorageVoteStore(): VoteStore {
  return {
    load: getVotes,
    save: setVotes,
  };
}

export type DisplayNameStore = {
  load(): Promise<string | null>;
  save(value: string | null): Promise<void>;
};

export function createMemoryDisplayNameStore(
  initial: string | null = null,
): DisplayNameStore {
  let current = initial;
  return {
    load() {
      return Promise.resolve(current);
    },
    save(value) {
      current = value;
      return Promise.resolve();
    },
  };
}

export function createStorageDisplayNameStore(): DisplayNameStore {
  return {
    load: getMockDisplayName,
    save: setMockDisplayName,
  };
}

export type ReportStore = {
  load(): Promise<MockReport[]>;
  save(value: MockReport[]): Promise<void>;
};

export function createMemoryReportStore(
  initial: MockReport[] = [],
): ReportStore {
  let current = initial.map((report) => ({ ...report }));
  return {
    load() {
      return Promise.resolve(current.map((report) => ({ ...report })));
    },
    save(value) {
      current = value.map((report) => ({ ...report }));
      return Promise.resolve();
    },
  };
}

export function createStorageReportStore(): ReportStore {
  return {
    load: getMockReports,
    save: setMockReports,
  };
}

export type RequestStore = {
  load(): Promise<MockRequests>;
  save(value: MockRequests): Promise<void>;
};

export function createMemoryRequestStore(
  initial: MockRequests = {},
): RequestStore {
  let current: MockRequests = { ...initial };
  return {
    load() {
      return Promise.resolve({ ...current });
    },
    save(value) {
      current = { ...value };
      return Promise.resolve();
    },
  };
}

export function createStorageRequestStore(): RequestStore {
  return {
    load: getMockRequests,
    save: setMockRequests,
  };
}

function cloneRegion(region: TextRegion): TextRegion {
  return {
    ...region,
    box: { ...region.box },
    ...(region.previews
      ? { previews: region.previews.map((preview) => ({ ...preview })) }
      : {}),
  };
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

function previewsFromRanked(
  ranked: readonly TranslationCandidate[],
  languages: readonly LanguageCode[],
): TranslationPreview[] {
  const previews: TranslationPreview[] = [];
  for (const language of languages) {
    const match = ranked.find((candidate) => candidate.language === language);
    if (match) {
      previews.push({
        id: match.id,
        language: match.language,
        text: match.text,
      });
    }
  }
  return previews;
}

function applyVote(
  candidate: TranslationCandidate,
  vote: 1 | -1 | undefined,
): TranslationCandidate {
  const myVote = vote ?? null;
  let upvotes = candidate.upvotes;
  let downvotes = candidate.downvotes;
  if (candidate.authorId !== MOCK_AUTHOR_ID) {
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
  private readonly displayNames: DisplayNameStore;
  private readonly reports: ReportStore;
  private readonly requests: RequestStore;

  constructor(
    posts: readonly FixturePost[] | undefined = fixturePosts,
    store: SubmissionStore = createMemorySubmissionStore(),
    votes: VoteStore = createMemoryVoteStore(),
    displayNames: DisplayNameStore = createMemoryDisplayNameStore(),
    reports: ReportStore = createMemoryReportStore(),
    requests: RequestStore = createMemoryRequestStore(),
  ) {
    this.posts = new Map(
      (posts ?? fixturePosts).map((post) => [
        post.illustId,
        {
          ...post,
          regions: post.regions.map(cloneRegion),
          candidates: post.candidates.map(cloneCandidate),
        },
      ]),
    );
    this.store = store;
    this.votes = votes;
    this.displayNames = displayNames;
    this.reports = reports;
    this.requests = requests;
  }

  private async publicName(
    authorId: string,
    fallback: string,
  ): Promise<string> {
    if (authorId !== MOCK_AUTHOR_ID) {
      return fallback;
    }
    return (await this.displayNames.load()) ?? MOCK_AUTHOR_ID;
  }

  private async withAuthorName(
    candidate: TranslationCandidate,
  ): Promise<TranslationCandidate> {
    return {
      ...candidate,
      authorName: await this.publicName(
        candidate.authorId,
        candidate.authorName || candidate.authorId,
      ),
    };
  }

  async getRegions(
    illustId: string,
    languages: readonly LanguageCode[],
  ): Promise<ReadResult<TextRegion[]>> {
    const regions = await this.readRegions(illustId);
    if (languages.length === 0) {
      return { ok: true, value: regions };
    }

    const stored = await this.store.load();
    const votes = await this.votes.load();
    const fixture = this.posts.get(illustId)?.candidates ?? [];
    const all = [...fixture, ...stored.candidates];

    return {
      ok: true,
      value: regions.map((region) => ({
        ...region,
        previews: previewsFromRanked(
          rankCandidates(
            all
              .filter((candidate) => candidate.regionId === region.id)
              .map((candidate) => applyVote(candidate, votes[candidate.id])),
          ),
          languages,
        ),
      })),
    };
  }

  async getTranslations(
    illustId: string,
    regionId: string,
  ): Promise<ReadResult<TranslationCandidate[]>> {
    const regions = await this.readRegions(illustId);
    if (!regions.some((region) => region.id === regionId)) {
      return { ok: true, value: [] };
    }

    const ranked = await this.rankedCandidates(illustId, regionId);
    return {
      ok: true,
      value: await Promise.all(
        ranked.map((candidate) =>
          this.withAuthorName(cloneCandidate(candidate)),
        ),
      ),
    };
  }

  private async rankedCandidates(
    illustId: string,
    regionId: string,
  ): Promise<TranslationCandidate[]> {
    const stored = await this.store.load();
    const votes = await this.votes.load();
    const fixture = this.posts.get(illustId)?.candidates ?? [];
    return rankCandidates(
      [...fixture, ...stored.candidates]
        .filter((candidate) => candidate.regionId === regionId)
        .map((candidate) => applyVote(candidate, votes[candidate.id])),
    );
  }

  async submit(draft: TranslationDraft): Promise<SubmitResponse> {
    const stored = await this.store.load();

    if (draft.kind === 'region') {
      const original = draft.original.trim();
      if (!original) {
        return { ok: false, error: 'invalid' };
      }

      const region: TextRegion = {
        id: nextId('mock-r-'),
        illustId: draft.illustId,
        pageIndex: draft.pageIndex,
        box: { ...draft.box },
        original,
        authorId: MOCK_AUTHOR_ID,
      };
      stored.regions.push(region);
      await this.store.save(stored);
      return { ok: true, value: { regionId: region.id } };
    }

    const regions = await this.readRegions(draft.illustId);
    if (!regions.some((region) => region.id === draft.regionId)) {
      return { ok: false, error: 'not_found' };
    }

    const text = draft.text.trim();
    const language = draft.language.trim();
    if (!text || !language) {
      return { ok: false, error: 'invalid' };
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
      authorId: MOCK_AUTHOR_ID,
      authorName: (await this.displayNames.load()) ?? MOCK_AUTHOR_ID,
    });
    await this.store.save(stored);
    return { ok: true, value: { regionId: draft.regionId, candidateId } };
  }

  async rate(candidateId: string, value: 1 | -1 | null): Promise<RateResponse> {
    const candidate = await this.findCandidate(candidateId);
    if (!candidate) {
      return { ok: false, error: 'not_found' };
    }
    if (candidate.authorId === MOCK_AUTHOR_ID) {
      return { ok: false, error: 'own_candidate' };
    }

    const votes = await this.votes.load();
    if (value === null) {
      delete votes[candidateId];
    } else {
      votes[candidateId] = value;
    }
    await this.votes.save(votes);
    return { ok: true, value: { counted: true } };
  }

  private async readRegions(illustId: string): Promise<TextRegion[]> {
    const stored = await this.store.load();
    const fixture = this.posts.get(illustId)?.regions ?? [];
    const extra = stored.regions.filter(
      (region) => region.illustId === illustId,
    );
    return [...fixture, ...extra].sort(compareRegions).map(cloneRegion);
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

  async deleteRegion(
    illustId: string,
    regionId: string,
  ): Promise<ModerationResponse> {
    const stored = await this.store.load();
    const storedRegion = stored.regions.find(
      (region) => region.id === regionId && region.illustId === illustId,
    );
    if (storedRegion) {
      if (storedRegion.authorId !== MOCK_AUTHOR_ID) {
        return { ok: false, error: 'forbidden' };
      }
      const remaining = await this.getTranslations(illustId, regionId);
      if (remaining.ok && remaining.value.length > 0) {
        return { ok: false, error: 'has_translations' };
      }
      stored.regions = stored.regions.filter(
        (region) => region.id !== regionId,
      );
      stored.candidates = stored.candidates.filter(
        (candidate) => candidate.regionId !== regionId,
      );
      await this.store.save(stored);
      return { ok: true };
    }

    const fixture = this.posts
      .get(illustId)
      ?.regions.find((region) => region.id === regionId);
    if (!fixture) {
      return { ok: false, error: 'not_found' };
    }
    return { ok: false, error: 'forbidden' };
  }

  async editRegion(
    illustId: string,
    regionId: string,
    changes: RegionChanges,
  ): Promise<ModerationResponse> {
    const original =
      changes.original === undefined ? undefined : changes.original.trim();
    if (original !== undefined && !original) {
      return { ok: false, error: 'invalid' };
    }
    const box =
      changes.box === undefined ? undefined : parseBoxInRange(changes.box);
    if (changes.box !== undefined && !box) {
      return { ok: false, error: 'invalid' };
    }
    if (original === undefined && !box) {
      return { ok: false, error: 'invalid' };
    }

    const stored = await this.store.load();
    const storedRegion = stored.regions.find(
      (region) => region.id === regionId && region.illustId === illustId,
    );
    if (storedRegion) {
      if (storedRegion.authorId !== MOCK_AUTHOR_ID) {
        return { ok: false, error: 'forbidden' };
      }
      const remaining = await this.getTranslations(illustId, regionId);
      if (remaining.ok && remaining.value.length > 0) {
        return { ok: false, error: 'has_translations' };
      }
      if (original !== undefined) {
        storedRegion.original = original;
      }
      if (box) {
        storedRegion.box = { ...box };
      }
      await this.store.save(stored);
      return { ok: true };
    }

    const fixture = this.posts
      .get(illustId)
      ?.regions.find((region) => region.id === regionId);
    if (!fixture) {
      return { ok: false, error: 'not_found' };
    }
    return { ok: false, error: 'forbidden' };
  }

  async deleteCandidate(candidateId: string): Promise<ModerationResponse> {
    const stored = await this.store.load();
    const storedCandidate = stored.candidates.find(
      (candidate) => candidate.id === candidateId,
    );
    if (storedCandidate) {
      if (storedCandidate.authorId !== MOCK_AUTHOR_ID) {
        return { ok: false, error: 'forbidden' };
      }
      stored.candidates = stored.candidates.filter(
        (candidate) => candidate.id !== candidateId,
      );
      await this.store.save(stored);
      return { ok: true };
    }

    for (const post of this.posts.values()) {
      if (post.candidates.some((candidate) => candidate.id === candidateId)) {
        return { ok: false, error: 'forbidden' };
      }
    }
    return { ok: false, error: 'not_found' };
  }

  restrictUser(
    userId: string,
    kind: RestrictionKind | null,
  ): Promise<ModerationResponse> {
    void userId;
    void kind;
    return Promise.resolve({ ok: false, error: 'unsupported' });
  }

  async getProfile(userId: string): Promise<ProfileResponse> {
    if (userId !== MOCK_AUTHOR_ID) {
      return { ok: false, error: 'not_found' };
    }

    const stored = await this.store.load();
    const regionById = new Map<string, TextRegion>();
    for (const post of this.posts.values()) {
      for (const region of post.regions) {
        regionById.set(region.id, region);
      }
    }
    for (const region of stored.regions) {
      regionById.set(region.id, region);
    }

    const activity: ProfileActivity[] = [];
    for (const region of stored.regions) {
      activity.push({
        kind: 'region',
        id: region.id,
        illustId: region.illustId,
        regionId: region.id,
        text: region.original,
        createdAt: null,
      });
    }
    for (const candidate of stored.candidates) {
      const region = regionById.get(candidate.regionId);
      if (!region) {
        continue;
      }
      activity.push({
        kind: 'translation',
        id: candidate.id,
        illustId: region.illustId,
        regionId: candidate.regionId,
        language: candidate.language,
        text: candidate.text,
        createdAt: null,
      });
    }

    return {
      ok: true,
      value: {
        id: MOCK_AUTHOR_ID,
        username: MOCK_AUTHOR_ID,
        displayName: await this.displayNames.load(),
        role: 'user',
        joinedAt: null,
        counts: {
          regions: stored.regions.length,
          translations: stored.candidates.length,
        },
        restriction: null,
        activity: activity.reverse().slice(0, PROFILE_ACTIVITY_LIMIT),
      },
    };
  }

  async setDisplayName(name: string | null): Promise<DisplayNameResponse> {
    const parsed = parseDisplayNameInput(name);
    if (!parsed.ok) {
      return { ok: false, error: 'invalid' };
    }
    await this.displayNames.save(parsed.name);
    return { ok: true, value: { displayName: parsed.name } };
  }

  async createReport(draft: ReportDraft): Promise<CreateReportResponse> {
    const note = draft.note === undefined ? null : draft.note.trim() || null;
    if (note && note.length > REPORT_NOTE_MAX) {
      return { ok: false, error: 'invalid' };
    }

    if (draft.kind === 'translation') {
      if (!oneOf(REPORT_REASONS, draft.reason)) {
        return { ok: false, error: 'invalid' };
      }
      if (draft.reason === 'other' && !note) {
        return { ok: false, error: 'invalid' };
      }
      const found = await this.findCandidate(draft.candidateId);
      if (!found) {
        return { ok: false, error: 'not_found' };
      }
      if (found.authorId === MOCK_AUTHOR_ID) {
        return { ok: false, error: 'forbidden' };
      }
      return this.saveOpenReport({
        kind: 'translation',
        regionId: found.regionId,
        candidateId: found.id,
        reason: draft.reason,
        note,
        original: null,
        box: null,
      });
    }

    const region = await this.findRegion(draft.regionId);
    if (!region) {
      return { ok: false, error: 'not_found' };
    }
    const translations = await this.getTranslations(region.illustId, region.id);
    const candidates = translations.ok ? translations.value : [];
    if (region.authorId === MOCK_AUTHOR_ID && candidates.length === 0) {
      return { ok: false, error: 'forbidden' };
    }

    const original =
      draft.original === undefined ? undefined : draft.original.trim();
    if (draft.original !== undefined && !original) {
      return { ok: false, error: 'invalid' };
    }
    const box = draft.box === undefined ? null : parseBoxInRange(draft.box);
    if (draft.box !== undefined && box === null) {
      return { ok: false, error: 'invalid' };
    }
    if (original === undefined && box === null) {
      return { ok: false, error: 'invalid' };
    }

    const textChanged = original !== undefined && original !== region.original;
    const boxChanged =
      box !== null &&
      (box.x !== region.box.x ||
        box.y !== region.box.y ||
        box.width !== region.box.width ||
        box.height !== region.box.height);
    if (!textChanged && !boxChanged) {
      return { ok: false, error: 'invalid' };
    }

    return this.saveOpenReport({
      kind: 'region_edit',
      regionId: region.id,
      candidateId: null,
      reason: null,
      note,
      original: textChanged ? (original ?? null) : null,
      box: boxChanged && box !== null ? { ...box } : null,
    });
  }

  listReports(cursor?: string | null): Promise<ReportPageResponse> {
    void cursor;
    return Promise.resolve({ ok: false, error: 'unsupported' });
  }

  resolveReport(
    reportId: string,
    action: ReportAction,
  ): Promise<ResolveReportResponse> {
    void reportId;
    void action;
    return Promise.resolve({ ok: false, error: 'unsupported' });
  }

  listModerationLog(cursor?: string | null): Promise<ModerationLogResponse> {
    void cursor;
    return Promise.resolve({ ok: false, error: 'unsupported' });
  }

  async getRequests(illustId: string): Promise<RequestsResponse> {
    return { ok: true, value: await this.readRequests(illustId) };
  }

  async setRequest(
    illustId: string,
    language: LanguageCode | null,
  ): Promise<RequestResponse> {
    const stored = await this.requests.load();
    if (language === null) {
      delete stored[illustId];
    } else {
      stored[illustId] = language;
    }
    await this.requests.save(stored);
    return { ok: true, value: await this.readRequests(illustId) };
  }

  getKnowledge(): Promise<UserKnowledge> {
    return Promise.resolve({ entries: [] });
  }

  private async readRequests(illustId: string): Promise<TranslationRequests> {
    const stored = await this.requests.load();
    const mine = stored[illustId] ?? null;
    const counts: Partial<Record<LanguageCode, number>> = {
      ...(this.posts.get(illustId)?.requestCounts ?? {}),
    };
    if (mine) {
      counts[mine] = (counts[mine] ?? 0) + 1;
    }
    return { counts, mine };
  }

  private async findRegion(regionId: string): Promise<TextRegion | null> {
    const stored = await this.store.load();
    const storedRegion = stored.regions.find(
      (region) => region.id === regionId,
    );
    if (storedRegion) {
      return storedRegion;
    }
    for (const post of this.posts.values()) {
      const region = post.regions.find((entry) => entry.id === regionId);
      if (region) {
        return region;
      }
    }
    return null;
  }

  private async saveOpenReport(
    draft: Omit<MockReport, 'id' | 'status' | 'createdAt'>,
  ): Promise<CreateReportResponse> {
    const stored = await this.reports.load();
    const duplicate = stored.some(
      (report) =>
        report.status === 'open' &&
        report.kind === draft.kind &&
        report.regionId === draft.regionId &&
        report.candidateId === draft.candidateId,
    );
    if (duplicate) {
      return { ok: false, error: 'already_reported' };
    }
    const id = nextId('report-');
    stored.push({
      ...draft,
      id,
      status: 'open',
      createdAt: new Date().toISOString(),
    });
    await this.reports.save(stored);
    return { ok: true, value: { id } };
  }
}
