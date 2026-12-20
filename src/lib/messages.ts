import { browser } from 'wxt/browser';
import type { AuthClient, AuthErrorCode, AuthResult } from './auth';
import type { TranslationProvider } from './provider/types';
import type { Session, VoteValue } from './storage';
import type { TextRegion, TranslationCandidate } from './types';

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
  value: VoteValue;
};

export type AuthRequestCodeRequest = {
  type: 'authRequestCode';
  email: string;
};

export type AuthVerifyCodeRequest = {
  type: 'authVerifyCode';
  email: string;
  code: string;
};

export type AuthSignOutRequest = {
  type: 'authSignOut';
};

export type AuthGetSessionRequest = {
  type: 'authGetSession';
};

export type ProviderRequest =
  GetRegionsRequest | GetTranslationsRequest | RateRequest;

export type AuthRequest =
  | AuthRequestCodeRequest
  | AuthVerifyCodeRequest
  | AuthSignOutRequest
  | AuthGetSessionRequest;

export type ProviderResponse =
  TextRegion[] | TranslationCandidate[] | undefined;

export type AuthResponse =
  AuthResult<undefined> | AuthResult<Session> | Session | null | undefined;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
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

export function isAuthRequestCodeRequest(
  message: unknown,
): message is AuthRequestCodeRequest {
  if (!isRecord(message)) {
    return false;
  }

  return (
    message.type === 'authRequestCode' && typeof message.email === 'string'
  );
}

export function isAuthVerifyCodeRequest(
  message: unknown,
): message is AuthVerifyCodeRequest {
  if (!isRecord(message)) {
    return false;
  }

  return (
    message.type === 'authVerifyCode' &&
    typeof message.email === 'string' &&
    typeof message.code === 'string'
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

export function isRateRequest(message: unknown): message is RateRequest {
  if (!isRecord(message)) {
    return false;
  }

  return (
    message.type === 'rate' &&
    typeof message.candidateId === 'string' &&
    (message.value === 1 || message.value === -1)
  );
}

/** Handle a popup auth message. Unknown messages are ignored. */
export async function handleAuthMessage(
  auth: AuthClient,
  message: unknown,
): Promise<AuthResponse> {
  if (isAuthRequestCodeRequest(message)) {
    return auth.requestCode(message.email);
  }

  if (isAuthVerifyCodeRequest(message)) {
    return auth.verifyCode(message.email, message.code);
  }

  if (isAuthSignOutRequest(message)) {
    await auth.signOut();
    return undefined;
  }

  if (isAuthGetSessionRequest(message)) {
    return auth.getSession();
  }

  return undefined;
}

/** Handle a content-script message. Unknown messages are ignored. */
export async function handleMessage(
  provider: TranslationProvider,
  message: unknown,
): Promise<ProviderResponse> {
  if (isGetRegionsRequest(message)) {
    return provider.getRegions(message.illustId);
  }

  if (isGetTranslationsRequest(message)) {
    return provider.getTranslations(message.illustId, message.regionId);
  }

  if (isRateRequest(message)) {
    await provider.rate(message.candidateId, message.value);
    return undefined;
  }

  return undefined;
}

export async function requestRegions(illustId: string): Promise<TextRegion[]> {
  try {
    const response: unknown = await browser.runtime.sendMessage({
      type: 'getRegions',
      illustId,
    } satisfies GetRegionsRequest);
    return Array.isArray(response) ? (response as TextRegion[]) : [];
  } catch {
    return [];
  }
}

export async function requestTranslations(
  illustId: string,
  regionId: string,
): Promise<TranslationCandidate[]> {
  try {
    const response: unknown = await browser.runtime.sendMessage({
      type: 'getTranslations',
      illustId,
      regionId,
    } satisfies GetTranslationsRequest);
    return Array.isArray(response) ? (response as TranslationCandidate[]) : [];
  } catch {
    return [];
  }
}

export async function sendRate(
  candidateId: string,
  value: VoteValue,
): Promise<void> {
  try {
    await browser.runtime.sendMessage({
      type: 'rate',
      candidateId,
      value,
    } satisfies RateRequest);
  } catch {
    // The vote is already stored locally. A missing worker must not throw.
  }
}

function isAuthErrorCode(value: unknown): value is AuthErrorCode {
  return (
    value === 'invalid_email' ||
    value === 'invalid_code' ||
    value === 'throttled' ||
    value === 'mail_unavailable' ||
    value === 'unauthorized' ||
    value === 'unavailable'
  );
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

export async function requestAuthCode(
  email: string,
): Promise<AuthResult<undefined>> {
  try {
    const response: unknown = await browser.runtime.sendMessage({
      type: 'authRequestCode',
      email,
    } satisfies AuthRequestCodeRequest);
    return parseAuthResult(response, () => undefined);
  } catch {
    return { ok: false, error: 'unavailable' };
  }
}

export async function verifyAuthCode(
  email: string,
  code: string,
): Promise<AuthResult<Session>> {
  try {
    const response: unknown = await browser.runtime.sendMessage({
      type: 'authVerifyCode',
      email,
      code,
    } satisfies AuthVerifyCodeRequest);
    return parseAuthResult(response, (entry) => {
      if (
        !isRecord(entry) ||
        typeof entry.token !== 'string' ||
        typeof entry.userId !== 'string' ||
        typeof entry.email !== 'string' ||
        typeof entry.expiresAt !== 'string'
      ) {
        return undefined;
      }
      return {
        token: entry.token,
        userId: entry.userId,
        email: entry.email,
        expiresAt: entry.expiresAt,
      };
    });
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

export async function requestAuthSession(): Promise<Session | null> {
  try {
    const response: unknown = await browser.runtime.sendMessage({
      type: 'authGetSession',
    } satisfies AuthGetSessionRequest);
    if (
      !isRecord(response) ||
      typeof response.token !== 'string' ||
      typeof response.userId !== 'string' ||
      typeof response.email !== 'string' ||
      typeof response.expiresAt !== 'string'
    ) {
      return null;
    }
    return {
      token: response.token,
      userId: response.userId,
      email: response.email,
      expiresAt: response.expiresAt,
    };
  } catch {
    return null;
  }
}
