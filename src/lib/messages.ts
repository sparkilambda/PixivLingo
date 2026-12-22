import { browser } from 'wxt/browser';
import {
  AUTH_ERROR_CODES,
  type AuthClient,
  type AuthErrorCode,
  type AuthResult,
} from './auth';
import { isRecord, oneOf, parseNormalizedBox, parseRole } from './guards';
import type { TranslationProvider } from './provider/types';
import type { PublicSession, Session, VoteValue } from './storage';
import {
  isModerationError,
  isRateError,
  isSubmitError,
  MODERATION_ERROR_CODES,
  MODERATION_FLAGS,
  RATE_ERROR_CODES,
  RESTRICTION_KINDS,
  SUBMIT_ERROR_CODES,
  type ModerationErrorCode,
  type ModerationFlag,
  type RateErrorCode,
  type RateResult,
  type RestrictionKind,
  type SubmitErrorCode,
  type SubmitResult,
  type TextRegion,
  type TranslationCandidate,
  type TranslationDraft,
} from './types';

export type GetRegionsRequest = {
  type: 'getRegions';
  illustId: string;
};

export type GetTranslationsRequest = {
  type: 'getTranslations';
  illustId: string;
  regionId: string;
};

export type RateRequest = {
  type: 'rate';
  candidateId: string;
  value: VoteValue | null;
};

export type RateResponse =
  { ok: true; value: RateResult } | { ok: false; error: RateErrorCode };

export type SubmitRequest = {
  type: 'submit';
  draft: TranslationDraft;
};

export type SubmitResponse =
  | { ok: true; value: SubmitResult }
  | { ok: false; error: SubmitErrorCode; until?: string };

export type DeleteRegionRequest = {
  type: 'deleteRegion';
  illustId: string;
  regionId: string;
};

export type DeleteCandidateRequest = {
  type: 'deleteCandidate';
  candidateId: string;
};

export type RestrictUserRequest = {
  type: 'restrictUser';
  userId: string;
  kind: RestrictionKind | null;
};

export type ModerationResponse =
  { ok: true } | { ok: false; error: ModerationErrorCode };

export type AuthSignInRequest = {
  type: 'authSignIn';
  username: string;
  password: string;
};

export type AuthSignUpRequest = {
  type: 'authSignUp';
  username: string;
  email: string;
  password: string;
};

export type AuthSignOutRequest = {
  type: 'authSignOut';
};

export type AuthGetSessionRequest = {
  type: 'authGetSession';
};

export type ProviderRequest =
  | GetRegionsRequest
  | GetTranslationsRequest
  | RateRequest
  | SubmitRequest
  | DeleteRegionRequest
  | DeleteCandidateRequest
  | RestrictUserRequest;

export type AuthRequest =
  | AuthSignInRequest
  | AuthSignUpRequest
  | AuthSignOutRequest
  | AuthGetSessionRequest;

export type ReadErrorCode = 'unavailable';

export type RegionsResponse =
  { ok: true; value: TextRegion[] } | { ok: false; error: ReadErrorCode };

export type TranslationsResponse =
  | { ok: true; value: TranslationCandidate[] }
  | { ok: false; error: ReadErrorCode };

export type ProviderResponse =
  | RegionsResponse
  | TranslationsResponse
  | SubmitResponse
  | RateResponse
  | ModerationResponse
  | undefined;

export type AuthResponse =
  | AuthResult<undefined>
  | AuthResult<PublicSession>
  | PublicSession
  | null
  | undefined;

export function isExtensionPageSender(
  sender: { tab?: unknown; url?: string },
  extensionRoot: string,
): boolean {
  return (
    sender.tab === undefined &&
    typeof sender.url === 'string' &&
    sender.url.startsWith(extensionRoot)
  );
}

function withoutToken(session: Session): PublicSession {
  return {
    userId: session.userId,
    username: session.username,
    email: session.email,
    expiresAt: session.expiresAt,
    role: session.role,
  };
}

function publicAuthResult(
  result: AuthResult<Session>,
): AuthResult<PublicSession> {
  if (!result.ok) {
    return result;
  }
  return { ok: true, value: withoutToken(result.value) };
}

export function isGetRegionsRequest(
  message: unknown,
): message is GetRegionsRequest {
  if (!isRecord(message)) {
    return false;
  }

  return message.type === 'getRegions' && typeof message.illustId === 'string';
}

export function isGetTranslationsRequest(
  message: unknown,
): message is GetTranslationsRequest {
  if (!isRecord(message)) {
    return false;
  }

  return (
    message.type === 'getTranslations' &&
    typeof message.illustId === 'string' &&
    typeof message.regionId === 'string'
  );
}

export function isAuthSignInRequest(
  message: unknown,
): message is AuthSignInRequest {
  if (!isRecord(message)) {
    return false;
  }

  return (
    message.type === 'authSignIn' &&
    typeof message.username === 'string' &&
    typeof message.password === 'string'
  );
}

export function isAuthSignUpRequest(
  message: unknown,
): message is AuthSignUpRequest {
  if (!isRecord(message)) {
    return false;
  }

  return (
    message.type === 'authSignUp' &&
    typeof message.username === 'string' &&
    typeof message.email === 'string' &&
    typeof message.password === 'string'
  );
}

export function isAuthSignOutRequest(
  message: unknown,
): message is AuthSignOutRequest {
  return isRecord(message) && message.type === 'authSignOut';
}

export function isAuthGetSessionRequest(
  message: unknown,
): message is AuthGetSessionRequest {
  return isRecord(message) && message.type === 'authGetSession';
}

function isModerationFlag(value: unknown): value is ModerationFlag {
  return oneOf(MODERATION_FLAGS, value);
}

function isFlags(value: unknown): value is ModerationFlag[] {
  return Array.isArray(value) && value.every(isModerationFlag);
}

function isTranslationDraft(value: unknown): value is TranslationDraft {
  if (!isRecord(value) || !isFlags(value.flags)) {
    return false;
  }

  if (value.kind === 'region') {
    if (
      typeof value.illustId !== 'string' ||
      typeof value.pageIndex !== 'number' ||
      parseNormalizedBox(value.box) === null ||
      typeof value.original !== 'string'
    ) {
      return false;
    }
    return value.translation === undefined;
  }

  if (value.kind === 'translation') {
    return (
      typeof value.illustId === 'string' &&
      typeof value.regionId === 'string' &&
      typeof value.language === 'string' &&
      typeof value.text === 'string'
    );
  }

  return false;
}

export function isSubmitRequest(message: unknown): message is SubmitRequest {
  if (!isRecord(message)) {
    return false;
  }

  return message.type === 'submit' && isTranslationDraft(message.draft);
}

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

export function isRateRequest(message: unknown): message is RateRequest {
  if (!isRecord(message)) {
    return false;
  }

  return (
    message.type === 'rate' &&
    typeof message.candidateId === 'string' &&
    (message.value === 1 || message.value === -1 || message.value === null)
  );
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

function isRestrictionKind(value: unknown): value is RestrictionKind {
  return oneOf(RESTRICTION_KINDS, value);
}

export function isDeleteRegionRequest(
  message: unknown,
): message is DeleteRegionRequest {
  if (!isRecord(message)) {
    return false;
  }

  return (
    message.type === 'deleteRegion' &&
    typeof message.illustId === 'string' &&
    typeof message.regionId === 'string'
  );
}

export function isDeleteCandidateRequest(
  message: unknown,
): message is DeleteCandidateRequest {
  if (!isRecord(message)) {
    return false;
  }

  return (
    message.type === 'deleteCandidate' &&
    typeof message.candidateId === 'string'
  );
}

export function isRestrictUserRequest(
  message: unknown,
): message is RestrictUserRequest {
  if (!isRecord(message)) {
    return false;
  }

  return (
    message.type === 'restrictUser' &&
    typeof message.userId === 'string' &&
    (message.kind === null || isRestrictionKind(message.kind))
  );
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

/** Handle a popup auth message. Unknown messages are ignored. */
export async function handleAuthMessage(
  auth: AuthClient,
  message: unknown,
): Promise<AuthResponse> {
  if (isAuthSignInRequest(message)) {
    return publicAuthResult(
      await auth.signIn(message.username, message.password),
    );
  }

  if (isAuthSignUpRequest(message)) {
    return publicAuthResult(
      await auth.signUp(message.username, message.email, message.password),
    );
  }

  if (isAuthSignOutRequest(message)) {
    await auth.signOut();
    return undefined;
  }

  if (isAuthGetSessionRequest(message)) {
    const session = await auth.getSession();
    return session ? withoutToken(session) : null;
  }

  return undefined;
}

/** Handle a content-script message. Unknown messages are ignored. */
export async function handleMessage(
  provider: TranslationProvider,
  message: unknown,
): Promise<ProviderResponse> {
  if (isGetRegionsRequest(message)) {
    try {
      return { ok: true, value: await provider.getRegions(message.illustId) };
    } catch {
      return { ok: false, error: 'unavailable' };
    }
  }

  if (isGetTranslationsRequest(message)) {
    try {
      return {
        ok: true,
        value: await provider.getTranslations(
          message.illustId,
          message.regionId,
        ),
      };
    } catch {
      return { ok: false, error: 'unavailable' };
    }
  }

  if (isRateRequest(message)) {
    try {
      const value = await provider.rate(message.candidateId, message.value);
      return { ok: true, value };
    } catch (error) {
      return {
        ok: false,
        error: isRateError(error) ? error.code : 'unavailable',
      };
    }
  }

  if (isSubmitRequest(message)) {
    try {
      const value = await provider.submit(message.draft);
      return { ok: true, value };
    } catch (error) {
      if (isSubmitError(error) && error.code === 'restricted' && error.until) {
        return { ok: false, error: error.code, until: error.until };
      }
      return {
        ok: false,
        error: isSubmitError(error) ? error.code : 'unavailable',
      };
    }
  }

  if (isDeleteRegionRequest(message)) {
    try {
      await provider.deleteRegion(message.illustId, message.regionId);
      return { ok: true };
    } catch (error) {
      return {
        ok: false,
        error: isModerationError(error) ? error.code : 'unavailable',
      };
    }
  }

  if (isDeleteCandidateRequest(message)) {
    try {
      await provider.deleteCandidate(message.candidateId);
      return { ok: true };
    } catch (error) {
      return {
        ok: false,
        error: isModerationError(error) ? error.code : 'unavailable',
      };
    }
  }

  if (isRestrictUserRequest(message)) {
    try {
      await provider.restrictUser(message.userId, message.kind);
      return { ok: true };
    } catch (error) {
      return {
        ok: false,
        error: isModerationError(error) ? error.code : 'unavailable',
      };
    }
  }

  return undefined;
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
  return { ok: true, value: value.value as TextRegion[] };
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
  return { ok: true, value: value.value as TranslationCandidate[] };
}

export async function requestRegions(
  illustId: string,
): Promise<RegionsResponse> {
  try {
    const response: unknown = await browser.runtime.sendMessage({
      type: 'getRegions',
      illustId,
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
  if (parsed === undefined && value.value !== undefined) {
    return { ok: false, error: 'unavailable' };
  }
  return { ok: true, value: parsed as T };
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
