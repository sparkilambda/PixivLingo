import { browser } from 'wxt/browser';
import { AUTH_ERROR_CODES, type AuthErrorCode, type AuthResult } from '../auth';
import { isRecord, oneOf, parseRole } from '../guards';
import {
  parseBrowseRecentPage,
  parseBrowseRequestedPage,
  parseBrowseTranslatedPage,
  parseBrowseUntranslatedPage,
  type BrowseRecentQuery,
  type BrowseRequestedQuery,
  type BrowseTranslatedQuery,
  type BrowseUntranslatedQuery,
} from '../browse';
import type { LanguageCode } from '../languages';
import type { PostMeta } from '../posts';
import type { PublicSession, VoteValue } from '../storage';
import {
  DISPLAY_NAME_ERROR_CODES,
  MODERATION_ERROR_CODES,
  FOLLOW_ERROR_CODES,
  PROFILE_ERROR_CODES,
  PROFILE_UPDATE_ERROR_CODES,
  RATE_ERROR_CODES,
  REPORT_ERROR_CODES,
  REQUEST_ERROR_CODES,
  SUBMIT_ERROR_CODES,
  type DisplayNameErrorCode,
  type ModerationErrorCode,
  type FollowErrorCode,
  type ProfileErrorCode,
  type ProfileUpdate,
  type ProfileUpdateErrorCode,
  type RateErrorCode,
  type RegionChanges,
  type ReportAction,
  type ReportDraft,
  type ReportErrorCode,
  type RequestErrorCode,
  type RestrictionKind,
  type SubmitErrorCode,
  type TextRegion,
  type TranslationCandidate,
  type TranslationDraft,
  type TranslationPreview,
} from '../types';
import { parseUserProfile } from '../profile';
import { parseTranslatedIllustList } from '../listing';
import { parseTranslationRequests } from '../requests';
import { parseModerationLogPage, parseReportPage } from '../reports';
import type {
  AuthGetSessionRequest,
  AuthSignInRequest,
  AuthSignOutRequest,
  AuthSignUpRequest,
  CreateReportRequest,
  CreateReportResponse,
  DeleteCandidateRequest,
  DeleteRegionRequest,
  EditRegionRequest,
  DisplayNameResponse,
  ClearProfileRequest,
  SetFollowRequest,
  GetProfileRequest,
  GetRegionsRequest,
  ListProfileWorksRequest,
  GetRequestsRequest,
  GetTranslatedIllustsRequest,
  GetTranslationsRequest,
  ListModerationLogRequest,
  ListReportsRequest,
  ModerationLogResponse,
  ModerationResponse,
  OpenProfileRequest,
  ProfileResponse,
  ProfileUpdateResponse,
  ProfileWorksResponse,
  ClearProfileResponse,
  FollowResponse,
  ReportPageResponse,
  BrowseRecentResponse,
  BrowseRequestedResponse,
  BrowseTranslatedResponse,
  BrowseUntranslatedResponse,
  RequestResponse,
  RequestsResponse,
  TranslatedIllustsResponse,
  ResolveReportRequest,
  ResolveReportResponse,
  SetDisplayNameRequest,
  SetRequestRequest,
  UpdateProfileRequest,
  BrowseRecentRequest,
  BrowseRequestedRequest,
  BrowseTranslatedRequest,
  BrowseUntranslatedRequest,
  RateRequest,
  RateResponse,
  RegionsResponse,
  RestrictUserRequest,
  SubmitRequest,
  SubmitResponse,
  TranslationsResponse,
} from './protocol';

function isSubmitErrorCode(value: unknown): value is SubmitErrorCode {
  return oneOf(SUBMIT_ERROR_CODES, value);
}

function parseSubmitResponse(value: unknown): SubmitResponse {
  if (!isRecord(value) || typeof value.ok !== 'boolean') {
    return { ok: false, error: 'unavailable' };
  }
  if (!value.ok) {
    const error = isSubmitErrorCode(value.error) ? value.error : 'unavailable';
    if (error === 'restricted' && typeof value.until === 'string') {
      return { ok: false, error, until: value.until };
    }
    return { ok: false, error };
  }
  if (
    !isRecord(value.value) ||
    typeof value.value.regionId !== 'string' ||
    (value.value.candidateId !== undefined &&
      typeof value.value.candidateId !== 'string')
  ) {
    return { ok: false, error: 'unavailable' };
  }

  return {
    ok: true,
    value: value.value.candidateId
      ? {
          regionId: value.value.regionId,
          candidateId: value.value.candidateId,
        }
      : { regionId: value.value.regionId },
  };
}

function isRateErrorCode(value: unknown): value is RateErrorCode {
  return oneOf(RATE_ERROR_CODES, value);
}

function parseRateResponse(value: unknown): RateResponse {
  if (!isRecord(value) || typeof value.ok !== 'boolean') {
    return { ok: false, error: 'unavailable' };
  }
  if (!value.ok) {
    return {
      ok: false,
      error: isRateErrorCode(value.error) ? value.error : 'unavailable',
    };
  }
  if (!isRecord(value.value) || typeof value.value.counted !== 'boolean') {
    return { ok: false, error: 'unavailable' };
  }
  return { ok: true, value: { counted: value.value.counted } };
}

function isModerationErrorCode(value: unknown): value is ModerationErrorCode {
  return oneOf(MODERATION_ERROR_CODES, value);
}

function parseModerationResponse(value: unknown): ModerationResponse {
  if (!isRecord(value) || typeof value.ok !== 'boolean') {
    return { ok: false, error: 'unavailable' };
  }
  if (!value.ok) {
    return {
      ok: false,
      error: isModerationErrorCode(value.error) ? value.error : 'unavailable',
    };
  }
  return { ok: true };
}

function parseRegionsResponse(value: unknown): RegionsResponse {
  if (!isRecord(value) || typeof value.ok !== 'boolean') {
    return { ok: false, error: 'unavailable' };
  }
  if (!value.ok) {
    return { ok: false, error: 'unavailable' };
  }
  if (!Array.isArray(value.value)) {
    return { ok: false, error: 'unavailable' };
  }
  return { ok: true, value: value.value.filter(isRegion) };
}

function parseTranslationsResponse(value: unknown): TranslationsResponse {
  if (!isRecord(value) || typeof value.ok !== 'boolean') {
    return { ok: false, error: 'unavailable' };
  }
  if (!value.ok) {
    return { ok: false, error: 'unavailable' };
  }
  if (!Array.isArray(value.value)) {
    return { ok: false, error: 'unavailable' };
  }
  return { ok: true, value: value.value.filter(isCandidate) };
}

function isPreview(value: unknown): value is TranslationPreview {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    typeof value.language === 'string' &&
    typeof value.text === 'string'
  );
}

function isRegion(value: unknown): value is TextRegion {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    typeof value.illustId === 'string' &&
    typeof value.pageIndex === 'number' &&
    isRecord(value.box) &&
    typeof value.original === 'string' &&
    (value.previews === undefined ||
      (Array.isArray(value.previews) && value.previews.every(isPreview)))
  );
}

function isCandidate(value: unknown): value is TranslationCandidate {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    typeof value.regionId === 'string' &&
    typeof value.language === 'string' &&
    typeof value.text === 'string' &&
    typeof value.authorId === 'string' &&
    typeof value.authorName === 'string'
  );
}

export async function requestRegions(
  illustId: string,
  languages: readonly LanguageCode[],
): Promise<RegionsResponse> {
  try {
    const response: unknown = await browser.runtime.sendMessage({
      type: 'getRegions',
      illustId,
      languages: [...languages],
    } satisfies GetRegionsRequest);
    return parseRegionsResponse(response);
  } catch {
    return { ok: false, error: 'unavailable' };
  }
}

export async function requestTranslations(
  illustId: string,
  regionId: string,
): Promise<TranslationsResponse> {
  try {
    const response: unknown = await browser.runtime.sendMessage({
      type: 'getTranslations',
      illustId,
      regionId,
    } satisfies GetTranslationsRequest);
    return parseTranslationsResponse(response);
  } catch {
    return { ok: false, error: 'unavailable' };
  }
}

export async function sendSubmit(
  draft: TranslationDraft,
): Promise<SubmitResponse> {
  try {
    const response: unknown = await browser.runtime.sendMessage({
      type: 'submit',
      draft,
    } satisfies SubmitRequest);
    return parseSubmitResponse(response);
  } catch {
    return { ok: false, error: 'unavailable' };
  }
}

export async function sendDeleteRegion(
  illustId: string,
  regionId: string,
): Promise<ModerationResponse> {
  try {
    const response: unknown = await browser.runtime.sendMessage({
      type: 'deleteRegion',
      illustId,
      regionId,
    } satisfies DeleteRegionRequest);
    return parseModerationResponse(response);
  } catch {
    return { ok: false, error: 'unavailable' };
  }
}

export async function sendEditRegion(
  illustId: string,
  regionId: string,
  changes: RegionChanges,
): Promise<ModerationResponse> {
  try {
    const response: unknown = await browser.runtime.sendMessage({
      type: 'editRegion',
      illustId,
      regionId,
      changes,
    } satisfies EditRegionRequest);
    return parseModerationResponse(response);
  } catch {
    return { ok: false, error: 'unavailable' };
  }
}

export async function sendDeleteCandidate(
  candidateId: string,
): Promise<ModerationResponse> {
  try {
    const response: unknown = await browser.runtime.sendMessage({
      type: 'deleteCandidate',
      candidateId,
    } satisfies DeleteCandidateRequest);
    return parseModerationResponse(response);
  } catch {
    return { ok: false, error: 'unavailable' };
  }
}

function isProfileErrorCode(value: unknown): value is ProfileErrorCode {
  return oneOf(PROFILE_ERROR_CODES, value);
}

function parseProfileResponse(value: unknown): ProfileResponse {
  if (!isRecord(value) || typeof value.ok !== 'boolean') {
    return { ok: false, error: 'unavailable' };
  }
  if (!value.ok) {
    return {
      ok: false,
      error: isProfileErrorCode(value.error) ? value.error : 'unavailable',
    };
  }
  const profile = parseUserProfile(value.value);
  if (!profile) {
    return { ok: false, error: 'unavailable' };
  }
  return { ok: true, value: profile };
}

export async function requestProfile(userId: string): Promise<ProfileResponse> {
  try {
    const response: unknown = await browser.runtime.sendMessage({
      type: 'getProfile',
      userId,
    } satisfies GetProfileRequest);
    return parseProfileResponse(response);
  } catch {
    return { ok: false, error: 'unavailable' };
  }
}

function isProfileUpdateErrorCode(
  value: unknown,
): value is ProfileUpdateErrorCode {
  return oneOf(PROFILE_UPDATE_ERROR_CODES, value);
}

function parseProfileUpdateResponse(value: unknown): ProfileUpdateResponse {
  if (!isRecord(value) || typeof value.ok !== 'boolean') {
    return { ok: false, error: 'unavailable' };
  }
  if (!value.ok) {
    const error = isProfileUpdateErrorCode(value.error)
      ? value.error
      : 'unavailable';
    if (error === 'restricted' && typeof value.until === 'string') {
      return { ok: false, error, until: value.until };
    }
    if (
      (error === 'invalid_link' || error === 'duplicate_link') &&
      typeof value.index === 'number'
    ) {
      return { ok: false, error, index: value.index };
    }
    return { ok: false, error };
  }
  const profile = parseUserProfile(value.value);
  if (!profile) {
    return { ok: false, error: 'unavailable' };
  }
  return { ok: true, value: profile };
}

export async function sendUpdateProfile(
  changes: ProfileUpdate,
): Promise<ProfileUpdateResponse> {
  try {
    const response: unknown = await browser.runtime.sendMessage({
      type: 'updateProfile',
      changes,
    } satisfies UpdateProfileRequest);
    return parseProfileUpdateResponse(response);
  } catch {
    return { ok: false, error: 'unavailable' };
  }
}

function parseProfileWorksResponse(value: unknown): ProfileWorksResponse {
  if (!isRecord(value) || typeof value.ok !== 'boolean') {
    return { ok: false, error: 'unavailable' };
  }
  if (!value.ok) {
    return {
      ok: false,
      error: isProfileErrorCode(value.error) ? value.error : 'unavailable',
    };
  }
  const page = parseBrowseTranslatedPage(value.value);
  if (!page) {
    return { ok: false, error: 'unavailable' };
  }
  return { ok: true, value: page };
}

export async function requestProfileWorks(
  userId: string,
  cursor?: string | null,
): Promise<ProfileWorksResponse> {
  try {
    const response: unknown = await browser.runtime.sendMessage({
      type: 'listProfileWorks',
      userId,
      cursor,
    } satisfies ListProfileWorksRequest);
    return parseProfileWorksResponse(response);
  } catch {
    return { ok: false, error: 'unavailable' };
  }
}

function isFollowErrorCode(value: unknown): value is FollowErrorCode {
  return oneOf(FOLLOW_ERROR_CODES, value);
}

function parseFollowResponse(value: unknown): FollowResponse {
  if (!isRecord(value) || typeof value.ok !== 'boolean') {
    return { ok: false, error: 'unavailable' };
  }
  if (!value.ok) {
    const error = isFollowErrorCode(value.error) ? value.error : 'unavailable';
    if (error === 'restricted' && typeof value.until === 'string') {
      return { ok: false, error, until: value.until };
    }
    return { ok: false, error };
  }
  if (
    !isRecord(value.value) ||
    typeof value.value.following !== 'number' ||
    typeof value.value.followers !== 'number'
  ) {
    return { ok: false, error: 'unavailable' };
  }
  return {
    ok: true,
    value: {
      following: value.value.following,
      followers: value.value.followers,
    },
  };
}

export async function sendSetFollow(
  userId: string,
  follow: boolean,
): Promise<FollowResponse> {
  try {
    const response: unknown = await browser.runtime.sendMessage({
      type: 'setFollow',
      userId,
      follow,
    } satisfies SetFollowRequest);
    return parseFollowResponse(response);
  } catch {
    return { ok: false, error: 'unavailable' };
  }
}

export async function sendClearProfile(
  userId: string,
): Promise<ClearProfileResponse> {
  try {
    const response: unknown = await browser.runtime.sendMessage({
      type: 'clearProfile',
      userId,
    } satisfies ClearProfileRequest);
    return parseModerationResponse(response);
  } catch {
    return { ok: false, error: 'unavailable' };
  }
}

export async function sendOpenProfile(userId: string): Promise<void> {
  try {
    await browser.runtime.sendMessage({
      type: 'openProfile',
      userId,
    } satisfies OpenProfileRequest);
  } catch {
    // The overlay keeps the panel open if the tab cannot be created.
  }
}

function isDisplayNameErrorCode(value: unknown): value is DisplayNameErrorCode {
  return oneOf(DISPLAY_NAME_ERROR_CODES, value);
}

function parseDisplayNameResponse(value: unknown): DisplayNameResponse {
  if (!isRecord(value) || typeof value.ok !== 'boolean') {
    return { ok: false, error: 'unavailable' };
  }
  if (!value.ok) {
    const error = isDisplayNameErrorCode(value.error)
      ? value.error
      : 'unavailable';
    if (error === 'restricted' && typeof value.until === 'string') {
      return { ok: false, error, until: value.until };
    }
    return { ok: false, error };
  }
  if (
    !isRecord(value.value) ||
    (value.value.displayName !== null &&
      typeof value.value.displayName !== 'string')
  ) {
    return { ok: false, error: 'unavailable' };
  }
  return { ok: true, value: { displayName: value.value.displayName } };
}

export async function sendSetDisplayName(
  displayName: string | null,
): Promise<DisplayNameResponse> {
  try {
    const response: unknown = await browser.runtime.sendMessage({
      type: 'setDisplayName',
      displayName,
    } satisfies SetDisplayNameRequest);
    return parseDisplayNameResponse(response);
  } catch {
    return { ok: false, error: 'unavailable' };
  }
}

export async function sendRestrictUser(
  userId: string,
  kind: RestrictionKind | null,
): Promise<ModerationResponse> {
  try {
    const response: unknown = await browser.runtime.sendMessage({
      type: 'restrictUser',
      userId,
      kind,
    } satisfies RestrictUserRequest);
    return parseModerationResponse(response);
  } catch {
    return { ok: false, error: 'unavailable' };
  }
}

export async function sendRate(
  candidateId: string,
  value: VoteValue | null,
): Promise<RateResponse> {
  try {
    const response: unknown = await browser.runtime.sendMessage({
      type: 'rate',
      candidateId,
      value,
    } satisfies RateRequest);
    return parseRateResponse(response);
  } catch {
    return { ok: false, error: 'unavailable' };
  }
}

function isAuthErrorCode(value: unknown): value is AuthErrorCode {
  return oneOf(AUTH_ERROR_CODES, value);
}

function parseMessageSession(entry: unknown): PublicSession | undefined {
  if (
    !isRecord(entry) ||
    typeof entry.userId !== 'string' ||
    typeof entry.username !== 'string' ||
    typeof entry.email !== 'string' ||
    typeof entry.expiresAt !== 'string'
  ) {
    return undefined;
  }
  return {
    userId: entry.userId,
    username: entry.username,
    email: entry.email,
    expiresAt: entry.expiresAt,
    role: parseRole(entry.role),
  };
}

function parseAuthResult<T>(
  value: unknown,
  parseValue: (entry: unknown) => T | undefined,
): AuthResult<T> {
  if (!isRecord(value) || typeof value.ok !== 'boolean') {
    return { ok: false, error: 'unavailable' };
  }
  if (!value.ok) {
    return {
      ok: false,
      error: isAuthErrorCode(value.error) ? value.error : 'unavailable',
    };
  }

  const parsed = parseValue(value.value);
  if (parsed === undefined) {
    return { ok: false, error: 'unavailable' };
  }
  return { ok: true, value: parsed };
}

export async function signInAuth(
  username: string,
  password: string,
): Promise<AuthResult<PublicSession>> {
  try {
    const response: unknown = await browser.runtime.sendMessage({
      type: 'authSignIn',
      username,
      password,
    } satisfies AuthSignInRequest);
    return parseAuthResult(response, parseMessageSession);
  } catch {
    return { ok: false, error: 'unavailable' };
  }
}

export async function signUpAuth(
  username: string,
  email: string,
  password: string,
): Promise<AuthResult<PublicSession>> {
  try {
    const response: unknown = await browser.runtime.sendMessage({
      type: 'authSignUp',
      username,
      email,
      password,
    } satisfies AuthSignUpRequest);
    return parseAuthResult(response, parseMessageSession);
  } catch {
    return { ok: false, error: 'unavailable' };
  }
}

export async function signOutAuth(): Promise<void> {
  try {
    await browser.runtime.sendMessage({
      type: 'authSignOut',
    } satisfies AuthSignOutRequest);
  } catch {
    // The popup still treats the user as signed out.
  }
}

function isReportErrorCode(value: unknown): value is ReportErrorCode {
  return oneOf(REPORT_ERROR_CODES, value);
}

function parseCreateReportResponse(value: unknown): CreateReportResponse {
  if (!isRecord(value) || typeof value.ok !== 'boolean') {
    return { ok: false, error: 'unavailable' };
  }
  if (!value.ok) {
    const error = isReportErrorCode(value.error) ? value.error : 'unavailable';
    if (error === 'restricted' && typeof value.until === 'string') {
      return { ok: false, error, until: value.until };
    }
    return { ok: false, error };
  }
  if (!isRecord(value.value) || typeof value.value.id !== 'string') {
    return { ok: false, error: 'unavailable' };
  }
  return { ok: true, value: { id: value.value.id } };
}

function parseReportPageResponse(value: unknown): ReportPageResponse {
  if (!isRecord(value) || typeof value.ok !== 'boolean') {
    return { ok: false, error: 'unavailable' };
  }
  if (!value.ok) {
    return {
      ok: false,
      error: isReportErrorCode(value.error) ? value.error : 'unavailable',
    };
  }
  const page = parseReportPage(value.value);
  if (!page) {
    return { ok: false, error: 'unavailable' };
  }
  return { ok: true, value: page };
}

function parseResolveReportResponse(value: unknown): ResolveReportResponse {
  if (!isRecord(value) || typeof value.ok !== 'boolean') {
    return { ok: false, error: 'unavailable' };
  }
  if (!value.ok) {
    return {
      ok: false,
      error: isReportErrorCode(value.error) ? value.error : 'unavailable',
    };
  }
  return { ok: true };
}

function parseModerationLogResponse(value: unknown): ModerationLogResponse {
  if (!isRecord(value) || typeof value.ok !== 'boolean') {
    return { ok: false, error: 'unavailable' };
  }
  if (!value.ok) {
    return {
      ok: false,
      error: isReportErrorCode(value.error) ? value.error : 'unavailable',
    };
  }
  const page = parseModerationLogPage(value.value);
  if (!page) {
    return { ok: false, error: 'unavailable' };
  }
  return { ok: true, value: page };
}

export async function sendCreateReport(
  draft: ReportDraft,
): Promise<CreateReportResponse> {
  try {
    const response: unknown = await browser.runtime.sendMessage({
      type: 'createReport',
      draft,
    } satisfies CreateReportRequest);
    return parseCreateReportResponse(response);
  } catch {
    return { ok: false, error: 'unavailable' };
  }
}

export async function requestReports(
  cursor?: string | null,
): Promise<ReportPageResponse> {
  try {
    const response: unknown = await browser.runtime.sendMessage({
      type: 'listReports',
      cursor,
    } satisfies ListReportsRequest);
    return parseReportPageResponse(response);
  } catch {
    return { ok: false, error: 'unavailable' };
  }
}

export async function sendResolveReport(
  reportId: string,
  action: ReportAction,
): Promise<ResolveReportResponse> {
  try {
    const response: unknown = await browser.runtime.sendMessage({
      type: 'resolveReport',
      reportId,
      action,
    } satisfies ResolveReportRequest);
    return parseResolveReportResponse(response);
  } catch {
    return { ok: false, error: 'unavailable' };
  }
}

export async function requestModerationLog(
  cursor?: string | null,
): Promise<ModerationLogResponse> {
  try {
    const response: unknown = await browser.runtime.sendMessage({
      type: 'listModerationLog',
      cursor,
    } satisfies ListModerationLogRequest);
    return parseModerationLogResponse(response);
  } catch {
    return { ok: false, error: 'unavailable' };
  }
}

function isRequestErrorCode(value: unknown): value is RequestErrorCode {
  return oneOf(REQUEST_ERROR_CODES, value);
}

function parseRequestsResponse(value: unknown): RequestsResponse {
  if (!isRecord(value) || typeof value.ok !== 'boolean') {
    return { ok: false, error: 'unavailable' };
  }
  if (!value.ok) {
    return { ok: false, error: 'unavailable' };
  }
  const parsed = parseTranslationRequests(value.value);
  if (!parsed) {
    return { ok: false, error: 'unavailable' };
  }
  return { ok: true, value: parsed };
}

function parseRequestResponse(value: unknown): RequestResponse {
  if (!isRecord(value) || typeof value.ok !== 'boolean') {
    return { ok: false, error: 'unavailable' };
  }
  if (!value.ok) {
    return {
      ok: false,
      error: isRequestErrorCode(value.error) ? value.error : 'unavailable',
    };
  }
  const parsed = parseTranslationRequests(value.value);
  if (!parsed) {
    return { ok: false, error: 'unavailable' };
  }
  return { ok: true, value: parsed };
}

export async function requestRequests(
  illustId: string,
): Promise<RequestsResponse> {
  try {
    const response: unknown = await browser.runtime.sendMessage({
      type: 'getRequests',
      illustId,
    } satisfies GetRequestsRequest);
    return parseRequestsResponse(response);
  } catch {
    return { ok: false, error: 'unavailable' };
  }
}

export async function requestTranslatedIllusts(
  illustIds: string[],
): Promise<TranslatedIllustsResponse> {
  try {
    const response: unknown = await browser.runtime.sendMessage({
      type: 'getTranslatedIllusts',
      illustIds,
    } satisfies GetTranslatedIllustsRequest);
    return parseBrowseResponse(response, parseTranslatedIllustList);
  } catch {
    return { ok: false, error: 'unavailable' };
  }
}

export async function sendSetRequest(
  illustId: string,
  language: LanguageCode | null,
  post?: PostMeta,
): Promise<RequestResponse> {
  try {
    const response: unknown = await browser.runtime.sendMessage({
      type: 'setRequest',
      illustId,
      language,
      ...(post ? { post } : {}),
    } satisfies SetRequestRequest);
    return parseRequestResponse(response);
  } catch {
    return { ok: false, error: 'unavailable' };
  }
}

function parseBrowseResponse<T>(
  value: unknown,
  parse: (page: unknown) => T | null,
): { ok: true; value: T } | { ok: false; error: 'unavailable' } {
  if (!isRecord(value) || typeof value.ok !== 'boolean' || !value.ok) {
    return { ok: false, error: 'unavailable' };
  }
  const parsed = parse(value.value);
  if (!parsed) {
    return { ok: false, error: 'unavailable' };
  }
  return { ok: true, value: parsed };
}

export async function requestBrowseTranslated(
  query: BrowseTranslatedQuery = {},
): Promise<BrowseTranslatedResponse> {
  try {
    const response: unknown = await browser.runtime.sendMessage({
      type: 'browseTranslated',
      ...query,
    } satisfies BrowseTranslatedRequest);
    return parseBrowseResponse(response, parseBrowseTranslatedPage);
  } catch {
    return { ok: false, error: 'unavailable' };
  }
}

export async function requestBrowseRequested(
  query: BrowseRequestedQuery,
): Promise<BrowseRequestedResponse> {
  try {
    const response: unknown = await browser.runtime.sendMessage({
      type: 'browseRequested',
      ...query,
    } satisfies BrowseRequestedRequest);
    return parseBrowseResponse(response, parseBrowseRequestedPage);
  } catch {
    return { ok: false, error: 'unavailable' };
  }
}

export async function requestBrowseRecent(
  query: BrowseRecentQuery = {},
): Promise<BrowseRecentResponse> {
  try {
    const response: unknown = await browser.runtime.sendMessage({
      type: 'browseRecent',
      ...query,
    } satisfies BrowseRecentRequest);
    return parseBrowseResponse(response, parseBrowseRecentPage);
  } catch {
    return { ok: false, error: 'unavailable' };
  }
}

export async function requestBrowseUntranslated(
  query: BrowseUntranslatedQuery = {},
): Promise<BrowseUntranslatedResponse> {
  try {
    const response: unknown = await browser.runtime.sendMessage({
      type: 'browseUntranslated',
      ...query,
    } satisfies BrowseUntranslatedRequest);
    return parseBrowseResponse(response, parseBrowseUntranslatedPage);
  } catch {
    return { ok: false, error: 'unavailable' };
  }
}

export async function requestAuthSession(): Promise<PublicSession | null> {
  try {
    const response: unknown = await browser.runtime.sendMessage({
      type: 'authGetSession',
    } satisfies AuthGetSessionRequest);
    return parseMessageSession(response) ?? null;
  } catch {
    return null;
  }
}
