import { apiFetch } from '../api';
import {
  browseQueryString,
  parseBrowseRecentPage,
  parseBrowseRequestedPage,
  parseBrowseTranslatedPage,
  parseBrowseUntranslatedPage,
  type BrowseRecentQuery,
  type BrowseRequestedQuery,
  type BrowseTranslatedQuery,
  type BrowseUntranslatedQuery,
} from '../browse';
import { isRecord, oneOf, parseNormalizedBox } from '../guards';
import type { PostMeta } from '../posts';
import type { LanguageCode } from '../languages';
import { parseUserProfile } from '../profile';
import { parseTranslatedIllusts } from '../listing';
import { parseTranslationRequests } from '../requests';
import { parseModerationLogPage, parseReportPage } from '../reports';
import { getSession } from '../storage';
import type {
  DisplayNameErrorCode,
  ModerationErrorCode,
  FollowErrorCode,
  FollowResult,
  ProfileErrorCode,
  ProfileUpdate,
  ProfileUpdateErrorCode,
  RegionChanges,
  ReportAction,
  ReportDraft,
  ReportErrorCode,
  RestrictionKind,
  SubmitResult,
  TextRegion,
  TranslationCandidate,
  TranslationDraft,
  TranslationPreview,
  UserKnowledge,
} from '../types';
import {
  FOLLOW_ERROR_CODES,
  PROFILE_UPDATE_ERROR_CODES,
  REPORT_ERROR_CODES,
} from '../types';
import type {
  CreateReportResponse,
  DisplayNameResponse,
  ModerationLogResponse,
  ModerationResponse,
  ProfileResponse,
  ProfileUpdateResponse,
  ProfileWorksResponse,
  ClearProfileResponse,
  FollowResponse,
  RateResponse,
  ReadResult,
  ReportPageResponse,
  BrowseRecentResponse,
  BrowseRequestedResponse,
  BrowseTranslatedResponse,
  BrowseUntranslatedResponse,
  RequestResponse,
  RequestsResponse,
  TranslatedIllustsResponse,
  ResolveReportResponse,
  SubmitResponse,
  TranslationProvider,
} from './types';

type FetchImpl = (
  input: RequestInfo | URL,
  init?: RequestInit,
) => Promise<Response>;

function isPreview(value: unknown): value is TranslationPreview {
  if (!isRecord(value)) {
    return false;
  }

  return (
    typeof value.id === 'string' &&
    typeof value.language === 'string' &&
    typeof value.text === 'string'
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
    parseNormalizedBox(value.box) !== null &&
    typeof value.original === 'string' &&
    (value.authorId === undefined ||
      value.authorId === null ||
      typeof value.authorId === 'string') &&
    (value.previews === undefined ||
      (Array.isArray(value.previews) && value.previews.every(isPreview)))
  );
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
    typeof value.authorName === 'string' &&
    (value.myVote === undefined ||
      value.myVote === null ||
      value.myVote === 1 ||
      value.myVote === -1)
  );
}

function profileErrorFromStatus(
  status: number,
  payload: unknown,
): ProfileErrorCode {
  if (status === 401) {
    return 'unauthorized';
  }
  if (status === 403) {
    if (isRecord(payload) && payload.error === 'profile_private') {
      return 'private';
    }
    return 'forbidden';
  }
  if (status === 404) {
    return 'not_found';
  }
  return 'unavailable';
}

function profileUpdateErrorFromStatus(
  status: number,
  payload: unknown,
): ProfileUpdateErrorCode {
  if (status === 401) {
    return 'unauthorized';
  }
  if (status === 403) {
    if (isRecord(payload) && payload.error === 'restricted') {
      return 'restricted';
    }
    return 'forbidden';
  }
  if (status === 404) {
    return 'not_found';
  }
  if (status === 429) {
    return 'rate_limited';
  }
  if (
    status === 400 &&
    isRecord(payload) &&
    typeof payload.error === 'string'
  ) {
    if (oneOf(PROFILE_UPDATE_ERROR_CODES, payload.error)) {
      return payload.error;
    }
    return 'invalid';
  }
  return 'unavailable';
}

function followErrorFromStatus(
  status: number,
  payload: unknown,
): FollowErrorCode {
  if (status === 401) {
    return 'unauthorized';
  }
  if (status === 403) {
    if (isRecord(payload) && payload.error === 'profile_private') {
      return 'private';
    }
    if (isRecord(payload) && payload.error === 'restricted') {
      return 'restricted';
    }
    return 'forbidden';
  }
  if (status === 404) {
    return 'not_found';
  }
  if (
    status === 400 &&
    isRecord(payload) &&
    typeof payload.error === 'string'
  ) {
    if (oneOf(FOLLOW_ERROR_CODES, payload.error)) {
      return payload.error;
    }
    return 'invalid';
  }
  return 'unavailable';
}

function parseFollowResult(value: unknown): FollowResult | null {
  if (
    !isRecord(value) ||
    typeof value.following !== 'number' ||
    typeof value.followers !== 'number'
  ) {
    return null;
  }
  return { following: value.following, followers: value.followers };
}

function displayNameErrorFromStatus(
  status: number,
  payload: unknown,
): DisplayNameErrorCode {
  if (status === 401) {
    return 'unauthorized';
  }
  if (status === 403) {
    if (isRecord(payload) && payload.error === 'restricted') {
      return 'restricted';
    }
    return 'forbidden';
  }
  if (status === 400) {
    return 'invalid';
  }
  if (status === 409) {
    return 'taken';
  }
  if (status === 429) {
    return 'rate_limited';
  }
  return 'unavailable';
}

function reportErrorFromStatus(
  status: number,
  payload: unknown,
): ReportErrorCode {
  if (status === 401) {
    return 'unauthorized';
  }
  if (status === 403) {
    if (isRecord(payload) && payload.error === 'restricted') {
      return 'restricted';
    }
    return 'forbidden';
  }
  if (status === 404) {
    return 'not_found';
  }
  if (status === 409) {
    if (isRecord(payload) && payload.error === 'report_closed') {
      return 'report_closed';
    }
    return 'already_reported';
  }
  if (status === 429) {
    return 'rate_limited';
  }
  if (status === 400) {
    return 'invalid';
  }
  if (isRecord(payload) && oneOf(REPORT_ERROR_CODES, payload.error)) {
    return payload.error;
  }
  return 'unavailable';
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
  if (status === 400) {
    return 'invalid';
  }
  return 'unavailable';
}

function parseRegionSubmit(value: unknown): SubmitResult | null {
  if (!isRecord(value) || typeof value.regionId !== 'string') {
    return null;
  }
  return { regionId: value.regionId };
}

function parseTranslationSubmit(
  value: unknown,
  regionId: string,
): SubmitResult | null {
  if (!isRecord(value)) {
    return null;
  }
  if (typeof value.regionId === 'string') {
    if (
      value.candidateId !== undefined &&
      typeof value.candidateId !== 'string'
    ) {
      return null;
    }
    return value.candidateId
      ? { regionId: value.regionId, candidateId: value.candidateId }
      : { regionId: value.regionId };
  }
  if (typeof value.candidateId === 'string') {
    return { regionId, candidateId: value.candidateId };
  }
  return null;
}

/** Reads regions and translations from the PixivLingo Worker API. */
export class RemoteProvider implements TranslationProvider {
  constructor(
    private readonly baseUrl: string,
    private readonly getToken: () => Promise<string | null>,
    private readonly fetchImpl: FetchImpl = apiFetch,
    private readonly getUserId: () => Promise<string | null> = async () =>
      (await getSession())?.userId ?? null,
  ) {}

  async getRegions(
    illustId: string,
    languages: readonly LanguageCode[],
  ): Promise<ReadResult<TextRegion[]>> {
    try {
      const query =
        languages.length > 0
          ? `?languages=${languages.map(encodeURIComponent).join(',')}`
          : '';
      const body = await this.getJson(
        `/v1/illusts/${encodeURIComponent(illustId)}/regions${query}`,
      );
      if (!Array.isArray(body) || !body.every(isTextRegion)) {
        return { ok: false, error: 'unavailable' };
      }
      return { ok: true, value: body };
    } catch {
      return { ok: false, error: 'unavailable' };
    }
  }

  async getTranslations(
    illustId: string,
    regionId: string,
  ): Promise<ReadResult<TranslationCandidate[]>> {
    try {
      const body = await this.getJson(
        `/v1/illusts/${encodeURIComponent(illustId)}/regions/${encodeURIComponent(regionId)}/translations`,
      );
      if (!Array.isArray(body) || !body.every(isCandidate)) {
        return { ok: false, error: 'unavailable' };
      }
      return { ok: true, value: body };
    } catch {
      return { ok: false, error: 'unavailable' };
    }
  }

  async submit(draft: TranslationDraft): Promise<SubmitResponse> {
    const token = await this.getToken();
    if (!token) {
      return { ok: false, error: 'unauthorized' };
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
            ...(draft.post ? { post: draft.post } : {}),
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
      return { ok: false, error: 'unavailable' };
    }

    if (response.status === 401) {
      return { ok: false, error: 'unauthorized' };
    }
    if (response.status === 400) {
      return { ok: false, error: 'invalid' };
    }
    if (response.status === 403) {
      let until: string | undefined;
      try {
        const payload: unknown = await response.json();
        if (
          isRecord(payload) &&
          payload.error === 'restricted' &&
          typeof payload.until === 'string'
        ) {
          until = payload.until;
        }
      } catch {
        until = undefined;
      }
      if (until) {
        return { ok: false, error: 'restricted', until };
      }
      return { ok: false, error: 'forbidden' };
    }
    if (response.status === 404) {
      return { ok: false, error: 'not_found' };
    }
    if (!response.ok) {
      return { ok: false, error: 'unavailable' };
    }

    let parsed: unknown;
    try {
      const payload: unknown = await response.json();
      parsed = payload;
    } catch {
      return { ok: false, error: 'unavailable' };
    }

    const value =
      draft.kind === 'region'
        ? parseRegionSubmit(parsed)
        : parseTranslationSubmit(parsed, draft.regionId);
    if (!value) {
      return { ok: false, error: 'unavailable' };
    }
    return { ok: true, value };
  }

  async rate(candidateId: string, value: 1 | -1 | null): Promise<RateResponse> {
    const token = await this.getToken();
    if (!token) {
      return { ok: false, error: 'unauthorized' };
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
      return { ok: false, error: 'unavailable' };
    }

    if (response.status === 401) {
      return { ok: false, error: 'unauthorized' };
    }
    if (response.status === 403) {
      return { ok: false, error: 'own_candidate' };
    }
    if (response.status === 404) {
      return { ok: false, error: 'not_found' };
    }
    if (response.status === 429) {
      return { ok: false, error: 'rate_limited' };
    }
    if (!response.ok) {
      return { ok: false, error: 'unavailable' };
    }

    if (value === null) {
      return { ok: true, value: { counted: true } };
    }

    let parsed: unknown;
    try {
      const payload: unknown = await response.json();
      parsed = payload;
    } catch {
      return { ok: false, error: 'unavailable' };
    }
    if (!isRecord(parsed) || typeof parsed.counted !== 'boolean') {
      return { ok: false, error: 'unavailable' };
    }
    return { ok: true, value: { counted: parsed.counted } };
  }

  async deleteRegion(
    illustId: string,
    regionId: string,
  ): Promise<ModerationResponse> {
    void illustId;
    return this.moderate(
      `/v1/regions/${encodeURIComponent(regionId)}`,
      'DELETE',
    );
  }

  async editRegion(
    illustId: string,
    regionId: string,
    changes: RegionChanges,
  ): Promise<ModerationResponse> {
    void illustId;
    return this.moderate(
      `/v1/regions/${encodeURIComponent(regionId)}`,
      'PATCH',
      changes,
    );
  }

  async deleteCandidate(candidateId: string): Promise<ModerationResponse> {
    return this.moderate(
      `/v1/candidates/${encodeURIComponent(candidateId)}`,
      'DELETE',
    );
  }

  async restrictUser(
    userId: string,
    kind: RestrictionKind | null,
  ): Promise<ModerationResponse> {
    const path = `/v1/users/${encodeURIComponent(userId)}/restriction`;
    if (kind === null) {
      return this.moderate(path, 'DELETE');
    }
    return this.moderate(path, 'PUT', { kind });
  }

  async getProfile(userId: string): Promise<ProfileResponse> {
    const token = await this.getToken();
    const headers: Record<string, string> = {};
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }

    let response: Response;
    try {
      response = await this.fetchImpl(
        `${this.baseUrl}/v1/users/${encodeURIComponent(userId)}/profile`,
        { headers },
      );
    } catch {
      return { ok: false, error: 'unavailable' };
    }

    let payload: unknown;
    try {
      payload = await response.json();
    } catch {
      payload = null;
    }

    if (!response.ok) {
      return {
        ok: false,
        error: profileErrorFromStatus(response.status, payload),
      };
    }

    const profile = parseUserProfile(payload);
    if (!profile) {
      return { ok: false, error: 'unavailable' };
    }
    return { ok: true, value: profile };
  }

  async updateProfile(changes: ProfileUpdate): Promise<ProfileUpdateResponse> {
    const token = await this.getToken();
    const userId = await this.getUserId();
    if (!token || !userId) {
      return { ok: false, error: 'unauthorized' };
    }

    let response: Response;
    try {
      response = await this.fetchImpl(
        `${this.baseUrl}/v1/users/${encodeURIComponent(userId)}/profile`,
        {
          method: 'PATCH',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(changes),
        },
      );
    } catch {
      return { ok: false, error: 'unavailable' };
    }

    let payload: unknown;
    try {
      payload = await response.json();
    } catch {
      payload = null;
    }

    if (!response.ok) {
      const mapped = profileUpdateErrorFromStatus(response.status, payload);
      if (
        mapped === 'restricted' &&
        isRecord(payload) &&
        typeof payload.until === 'string'
      ) {
        return { ok: false, error: mapped, until: payload.until };
      }
      if (
        (mapped === 'invalid_link' || mapped === 'duplicate_link') &&
        isRecord(payload) &&
        typeof payload.index === 'number'
      ) {
        return { ok: false, error: mapped, index: payload.index };
      }
      return { ok: false, error: mapped };
    }

    const profile = parseUserProfile(payload);
    if (!profile) {
      return { ok: false, error: 'unavailable' };
    }
    return { ok: true, value: profile };
  }

  async listProfileWorks(
    userId: string,
    cursor?: string | null,
  ): Promise<ProfileWorksResponse> {
    const token = await this.getToken();
    const headers: Record<string, string> = {};
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
    const query =
      cursor && cursor.length > 0
        ? `?cursor=${encodeURIComponent(cursor)}`
        : '';

    let response: Response;
    try {
      response = await this.fetchImpl(
        `${this.baseUrl}/v1/users/${encodeURIComponent(userId)}/works${query}`,
        { headers },
      );
    } catch {
      return { ok: false, error: 'unavailable' };
    }

    let payload: unknown;
    try {
      payload = await response.json();
    } catch {
      payload = null;
    }

    if (!response.ok) {
      return {
        ok: false,
        error: profileErrorFromStatus(response.status, payload),
      };
    }

    const page = parseBrowseTranslatedPage(payload);
    if (!page) {
      return { ok: false, error: 'unavailable' };
    }
    return { ok: true, value: page };
  }

  async clearProfile(userId: string): Promise<ClearProfileResponse> {
    return this.moderate(
      `/v1/users/${encodeURIComponent(userId)}/about`,
      'DELETE',
    );
  }

  async setFollow(userId: string, follow: boolean): Promise<FollowResponse> {
    const token = await this.getToken();
    if (!token) {
      return { ok: false, error: 'unauthorized' };
    }

    let response: Response;
    try {
      response = await this.fetchImpl(
        `${this.baseUrl}/v1/users/${encodeURIComponent(userId)}/follow`,
        {
          method: follow ? 'PUT' : 'DELETE',
          headers: { Authorization: `Bearer ${token}` },
        },
      );
    } catch {
      return { ok: false, error: 'unavailable' };
    }

    let payload: unknown;
    try {
      payload = await response.json();
    } catch {
      payload = null;
    }

    if (!response.ok) {
      const mapped = followErrorFromStatus(response.status, payload);
      if (
        mapped === 'restricted' &&
        isRecord(payload) &&
        typeof payload.until === 'string'
      ) {
        return { ok: false, error: mapped, until: payload.until };
      }
      return { ok: false, error: mapped };
    }

    const result = parseFollowResult(payload);
    if (!result) {
      return { ok: false, error: 'unavailable' };
    }
    return { ok: true, value: result };
  }

  async setDisplayName(name: string | null): Promise<DisplayNameResponse> {
    const token = await this.getToken();
    const userId = await this.getUserId();
    if (!token || !userId) {
      return { ok: false, error: 'unauthorized' };
    }

    let response: Response;
    try {
      response = await this.fetchImpl(
        `${this.baseUrl}/v1/users/${encodeURIComponent(userId)}/display-name`,
        {
          method: 'PUT',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ displayName: name }),
        },
      );
    } catch {
      return { ok: false, error: 'unavailable' };
    }

    let payload: unknown;
    try {
      payload = await response.json();
    } catch {
      payload = null;
    }

    if (!response.ok) {
      const mapped = displayNameErrorFromStatus(response.status, payload);
      if (
        mapped === 'restricted' &&
        isRecord(payload) &&
        typeof payload.until === 'string'
      ) {
        return { ok: false, error: mapped, until: payload.until };
      }
      return { ok: false, error: mapped };
    }

    if (
      !isRecord(payload) ||
      (payload.displayName !== null && typeof payload.displayName !== 'string')
    ) {
      return { ok: false, error: 'unavailable' };
    }
    return { ok: true, value: { displayName: payload.displayName } };
  }

  async createReport(draft: ReportDraft): Promise<CreateReportResponse> {
    const token = await this.getToken();
    if (!token) {
      return { ok: false, error: 'unauthorized' };
    }

    let response: Response;
    try {
      response = await this.fetchImpl(`${this.baseUrl}/v1/reports`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(draft),
      });
    } catch {
      return { ok: false, error: 'unavailable' };
    }

    let payload: unknown;
    try {
      payload = await response.json();
    } catch {
      payload = null;
    }

    if (!response.ok) {
      const mapped = reportErrorFromStatus(response.status, payload);
      if (
        mapped === 'restricted' &&
        isRecord(payload) &&
        typeof payload.until === 'string'
      ) {
        return { ok: false, error: mapped, until: payload.until };
      }
      return { ok: false, error: mapped };
    }

    if (!isRecord(payload) || typeof payload.id !== 'string') {
      return { ok: false, error: 'unavailable' };
    }
    return { ok: true, value: { id: payload.id } };
  }

  async listReports(cursor?: string | null): Promise<ReportPageResponse> {
    return this.getModeratorPage('/v1/reports', cursor, parseReportPage);
  }

  async resolveReport(
    reportId: string,
    action: ReportAction,
  ): Promise<ResolveReportResponse> {
    const token = await this.getToken();
    if (!token) {
      return { ok: false, error: 'unauthorized' };
    }

    let response: Response;
    try {
      response = await this.fetchImpl(
        `${this.baseUrl}/v1/reports/${encodeURIComponent(reportId)}/resolution`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ action }),
        },
      );
    } catch {
      return { ok: false, error: 'unavailable' };
    }

    if (response.status === 204 || response.ok) {
      return { ok: true };
    }

    let payload: unknown;
    try {
      payload = await response.json();
    } catch {
      payload = null;
    }
    return {
      ok: false,
      error: reportErrorFromStatus(response.status, payload),
    };
  }

  async listModerationLog(
    cursor?: string | null,
  ): Promise<ModerationLogResponse> {
    return this.getModeratorPage(
      '/v1/moderation/actions',
      cursor,
      parseModerationLogPage,
    );
  }

  async getRequests(illustId: string): Promise<RequestsResponse> {
    try {
      const body = await this.getJson(
        `/v1/illusts/${encodeURIComponent(illustId)}/request`,
      );
      const parsed = parseTranslationRequests(body);
      if (!parsed) {
        return { ok: false, error: 'unavailable' };
      }
      return { ok: true, value: parsed };
    } catch {
      return { ok: false, error: 'unavailable' };
    }
  }

  async setRequest(
    illustId: string,
    language: LanguageCode | null,
    post?: PostMeta,
  ): Promise<RequestResponse> {
    const token = await this.getToken();
    if (!token) {
      return { ok: false, error: 'unauthorized' };
    }

    const path = `/v1/illusts/${encodeURIComponent(illustId)}/request`;
    let response: Response;
    try {
      response = await this.fetchImpl(`${this.baseUrl}${path}`, {
        method: language === null ? 'DELETE' : 'PUT',
        headers: {
          Authorization: `Bearer ${token}`,
          ...(language === null ? {} : { 'Content-Type': 'application/json' }),
        },
        body:
          language === null
            ? undefined
            : JSON.stringify(post ? { language, post } : { language }),
      });
    } catch {
      return { ok: false, error: 'unavailable' };
    }

    if (response.status === 401) {
      return { ok: false, error: 'unauthorized' };
    }
    if (response.status === 400) {
      return { ok: false, error: 'invalid_language' };
    }
    if (response.status === 429) {
      return { ok: false, error: 'rate_limited' };
    }
    if (!response.ok) {
      return { ok: false, error: 'unavailable' };
    }

    let payload: unknown;
    try {
      payload = await response.json();
    } catch {
      return { ok: false, error: 'unavailable' };
    }
    const parsed = parseTranslationRequests(payload);
    if (!parsed) {
      return { ok: false, error: 'unavailable' };
    }
    return { ok: true, value: parsed };
  }

  async browseTranslated(
    query: BrowseTranslatedQuery = {},
  ): Promise<BrowseTranslatedResponse> {
    return this.getBrowsePage(
      `/v1/browse/translated${browseQueryString({
        language: query.language ?? undefined,
        q: query.q,
        cursor: query.cursor ?? undefined,
        following: query.following ? '1' : undefined,
      })}`,
      parseBrowseTranslatedPage,
    );
  }

  async browseRequested(
    query: BrowseRequestedQuery,
  ): Promise<BrowseRequestedResponse> {
    return this.getBrowsePage(
      `/v1/browse/requested${browseQueryString({
        language: query.language,
        cursor: query.cursor ?? undefined,
      })}`,
      parseBrowseRequestedPage,
    );
  }

  async browseRecent(
    query: BrowseRecentQuery = {},
  ): Promise<BrowseRecentResponse> {
    return this.getBrowsePage(
      `/v1/browse/recent${browseQueryString({
        language: query.language ?? undefined,
        cursor: query.cursor ?? undefined,
        following: query.following ? '1' : undefined,
      })}`,
      parseBrowseRecentPage,
    );
  }

  async browseUntranslated(
    query: BrowseUntranslatedQuery = {},
  ): Promise<BrowseUntranslatedResponse> {
    return this.getBrowsePage(
      `/v1/browse/untranslated${browseQueryString({
        language: query.language ?? undefined,
        cursor: query.cursor ?? undefined,
      })}`,
      parseBrowseUntranslatedPage,
    );
  }

  async getTranslatedIllusts(
    illustIds: readonly string[],
  ): Promise<TranslatedIllustsResponse> {
    const ids = illustIds.map((id) => encodeURIComponent(id)).join(',');
    return this.getBrowsePage(
      `/v1/illusts/translated?ids=${ids}`,
      parseTranslatedIllusts,
    );
  }

  getKnowledge(): Promise<UserKnowledge> {
    return Promise.resolve({ entries: [] });
  }

  private async getBrowsePage<T>(
    path: string,
    parse: (value: unknown) => T | null,
  ): Promise<ReadResult<T>> {
    try {
      const body = await this.getJson(path);
      const parsed = parse(body);
      if (!parsed) {
        return { ok: false, error: 'unavailable' };
      }
      return { ok: true, value: parsed };
    } catch {
      return { ok: false, error: 'unavailable' };
    }
  }

  private async getModeratorPage<T>(
    path: string,
    cursor: string | null | undefined,
    parse: (value: unknown) => T | null,
  ): Promise<{ ok: true; value: T } | { ok: false; error: ReportErrorCode }> {
    const token = await this.getToken();
    if (!token) {
      return { ok: false, error: 'unauthorized' };
    }

    const query =
      cursor && cursor.length > 0
        ? `?cursor=${encodeURIComponent(cursor)}`
        : '';
    let response: Response;
    try {
      response = await this.fetchImpl(`${this.baseUrl}${path}${query}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
    } catch {
      return { ok: false, error: 'unavailable' };
    }

    let payload: unknown;
    try {
      payload = await response.json();
    } catch {
      payload = null;
    }
    if (!response.ok) {
      return {
        ok: false,
        error: reportErrorFromStatus(response.status, payload),
      };
    }
    const parsed = parse(payload);
    if (!parsed) {
      return { ok: false, error: 'unavailable' };
    }
    return { ok: true, value: parsed };
  }

  private async moderate(
    path: string,
    method: 'PUT' | 'PATCH' | 'DELETE',
    body?: unknown,
  ): Promise<ModerationResponse> {
    const token = await this.getToken();
    if (!token) {
      return { ok: false, error: 'unauthorized' };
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
      return { ok: false, error: 'unavailable' };
    }

    if (response.status === 204 || response.ok) {
      return { ok: true };
    }
    return { ok: false, error: moderationErrorFromStatus(response.status) };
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
    if (!response.ok) {
      throw new Error(`Remote provider request failed: ${response.status}`);
    }
    const payload: unknown = await response.json();
    return payload;
  }
}
