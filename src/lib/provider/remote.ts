import {
  ModerationError,
  RateError,
  SubmitError,
  type ModerationErrorCode,
  type RateResult,
  type RestrictionKind,
  type SubmitResult,
  type TextRegion,
  type TranslationCandidate,
  type TranslationDraft,
  type UserKnowledge,
} from '../types';
import { apiFetch } from '../api';
import type { TranslationProvider } from './types';

type FetchImpl = typeof fetch;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isNormalizedBox(value: unknown): boolean {
  if (!isRecord(value)) {
    return false;
  }

  return (
    typeof value.x === 'number' &&
    typeof value.y === 'number' &&
    typeof value.width === 'number' &&
    typeof value.height === 'number'
  );
}

function isTextRegion(value: unknown): value is TextRegion {
  if (!isRecord(value)) {
    return false;
  }

  return (
    typeof value.id === 'string' &&
    typeof value.illustId === 'string' &&
    typeof value.pageIndex === 'number' &&
    isNormalizedBox(value.box) &&
    typeof value.original === 'string' &&
    (value.authorId === undefined ||
      value.authorId === null ||
      typeof value.authorId === 'string')
  );
}

function isAuthorRestriction(value: unknown): boolean {
  if (value === undefined || value === null) {
    return true;
  }
  return isRecord(value) && typeof value.until === 'string';
}

function isCandidate(value: unknown): value is TranslationCandidate {
  if (!isRecord(value)) {
    return false;
  }

  return (
    typeof value.id === 'string' &&
    typeof value.regionId === 'string' &&
    typeof value.language === 'string' &&
    typeof value.text === 'string' &&
    typeof value.upvotes === 'number' &&
    typeof value.downvotes === 'number' &&
    typeof value.score === 'number' &&
    typeof value.authorId === 'string' &&
    (value.myVote === undefined ||
      value.myVote === null ||
      value.myVote === 1 ||
      value.myVote === -1) &&
    isAuthorRestriction(value.authorRestriction)
  );
}

function moderationErrorFromStatus(status: number): ModerationErrorCode {
  if (status === 401) {
    return 'unauthorized';
  }
  if (status === 403) {
    return 'forbidden';
  }
  if (status === 404) {
    return 'not_found';
  }
  if (status === 409) {
    return 'has_translations';
  }
  return 'unavailable';
}

async function readJson(response: Response): Promise<unknown> {
  if (!response.ok) {
    throw new Error(`Remote provider request failed: ${response.status}`);
  }

  return response.json();
}

/** Reads regions and translations from the PixivLingo Worker API. */
export class RemoteProvider implements TranslationProvider {
  constructor(
    private readonly baseUrl: string,
    private readonly getToken: () => Promise<string | null>,
    private readonly fetchImpl: FetchImpl = apiFetch,
  ) {}

  async getRegions(illustId: string): Promise<TextRegion[]> {
    const body = await this.getJson(
      `/v1/illusts/${encodeURIComponent(illustId)}/regions`,
    );
    if (!Array.isArray(body) || !body.every(isTextRegion)) {
      throw new Error('Remote provider returned a malformed region list');
    }
    return body;
  }

  async getTranslations(
    illustId: string,
    regionId: string,
  ): Promise<TranslationCandidate[]> {
    const body = await this.getJson(
      `/v1/illusts/${encodeURIComponent(illustId)}/regions/${encodeURIComponent(regionId)}/translations`,
    );
    if (!Array.isArray(body) || !body.every(isCandidate)) {
      throw new Error('Remote provider returned a malformed translation list');
    }
    return body;
  }

  async submit(draft: TranslationDraft): Promise<SubmitResult> {
    const token = await this.getToken();
    if (!token) {
      throw new SubmitError('unauthorized');
    }

    const path =
      draft.kind === 'region'
        ? `/v1/illusts/${encodeURIComponent(draft.illustId)}/regions`
        : `/v1/illusts/${encodeURIComponent(draft.illustId)}/regions/${encodeURIComponent(draft.regionId)}/translations`;
    const body =
      draft.kind === 'region'
        ? {
            pageIndex: draft.pageIndex,
            box: draft.box,
            original: draft.original,
            flags: draft.flags,
          }
        : {
            language: draft.language,
            text: draft.text,
            flags: draft.flags,
          };

    let response: Response;
    try {
      response = await this.fetchImpl(`${this.baseUrl}${path}`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
      });
    } catch {
      throw new SubmitError('unavailable');
    }

    if (response.status === 401) {
      throw new SubmitError('unauthorized');
    }
    if (response.status === 400) {
      throw new SubmitError('invalid');
    }
    if (response.status === 403) {
      let until: string | undefined;
      try {
        const body: unknown = await response.json();
        if (
          isRecord(body) &&
          body.error === 'restricted' &&
          typeof body.until === 'string'
        ) {
          until = body.until;
        }
      } catch {
        until = undefined;
      }
      if (until) {
        throw new SubmitError('restricted', undefined, until);
      }
      throw new SubmitError('unavailable');
    }
    if (response.status === 404) {
      throw new SubmitError('not_found');
    }
    if (!response.ok) {
      throw new SubmitError('unavailable');
    }

    let parsed: unknown;
    try {
      parsed = await response.json();
    } catch {
      throw new SubmitError('unavailable');
    }

    if (!isRecord(parsed) || typeof parsed.regionId !== 'string') {
      if (
        draft.kind === 'translation' &&
        isRecord(parsed) &&
        typeof parsed.candidateId === 'string'
      ) {
        return { regionId: draft.regionId, candidateId: parsed.candidateId };
      }
      throw new SubmitError('unavailable');
    }

    if (
      parsed.candidateId !== undefined &&
      typeof parsed.candidateId !== 'string'
    ) {
      throw new SubmitError('unavailable');
    }

    return parsed.candidateId
      ? { regionId: parsed.regionId, candidateId: parsed.candidateId }
      : { regionId: parsed.regionId };
  }

  async rate(candidateId: string, value: 1 | -1 | null): Promise<RateResult> {
    const token = await this.getToken();
    if (!token) {
      throw new RateError('unauthorized');
    }

    const path = `/v1/candidates/${encodeURIComponent(candidateId)}/vote`;
    let response: Response;
    try {
      response = await this.fetchImpl(`${this.baseUrl}${path}`, {
        method: value === null ? 'DELETE' : 'PUT',
        headers: {
          Authorization: `Bearer ${token}`,
          ...(value === null ? {} : { 'Content-Type': 'application/json' }),
        },
        body: value === null ? undefined : JSON.stringify({ value }),
      });
    } catch {
      throw new RateError('unavailable');
    }

    if (response.status === 401) {
      throw new RateError('unauthorized');
    }
    if (response.status === 403) {
      throw new RateError('own_candidate');
    }
    if (response.status === 404) {
      throw new RateError('not_found');
    }
    if (response.status === 429) {
      throw new RateError('rate_limited');
    }
    if (!response.ok) {
      throw new RateError('unavailable');
    }

    if (value === null) {
      return { counted: true };
    }

    let parsed: unknown;
    try {
      parsed = await response.json();
    } catch {
      throw new RateError('unavailable');
    }
    if (!isRecord(parsed) || typeof parsed.counted !== 'boolean') {
      throw new RateError('unavailable');
    }
    return { counted: parsed.counted };
  }

  async deleteRegion(illustId: string, regionId: string): Promise<void> {
    void illustId;
    await this.moderate(
      `/v1/regions/${encodeURIComponent(regionId)}`,
      'DELETE',
    );
  }

  async deleteCandidate(candidateId: string): Promise<void> {
    await this.moderate(
      `/v1/candidates/${encodeURIComponent(candidateId)}`,
      'DELETE',
    );
  }

  async restrictUser(
    userId: string,
    kind: RestrictionKind | null,
  ): Promise<void> {
    const path = `/v1/users/${encodeURIComponent(userId)}/restriction`;
    if (kind === null) {
      await this.moderate(path, 'DELETE');
      return;
    }
    await this.moderate(path, 'PUT', { kind });
  }

  async getKnowledge(): Promise<UserKnowledge> {
    return { entries: [] };
  }

  private async moderate(
    path: string,
    method: 'PUT' | 'DELETE',
    body?: unknown,
  ): Promise<void> {
    const token = await this.getToken();
    if (!token) {
      throw new ModerationError('unauthorized');
    }

    let response: Response;
    try {
      response = await this.fetchImpl(`${this.baseUrl}${path}`, {
        method,
        headers: {
          Authorization: `Bearer ${token}`,
          ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
        },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
    } catch {
      throw new ModerationError('unavailable');
    }

    if (response.status === 204 || response.ok) {
      return;
    }
    throw new ModerationError(moderationErrorFromStatus(response.status));
  }

  private async getJson(path: string): Promise<unknown> {
    const headers = new Headers();
    const token = await this.getToken();
    if (token) {
      headers.set('Authorization', `Bearer ${token}`);
    }

    const response = await this.fetchImpl(`${this.baseUrl}${path}`, {
      headers,
    });
    return readJson(response);
  }
}
