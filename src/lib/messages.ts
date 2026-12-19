import { browser } from 'wxt/browser';
import type { TranslationProvider } from './provider/types';
import type { VoteValue } from './storage';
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

export type ProviderRequest =
  GetRegionsRequest | GetTranslationsRequest | RateRequest;

export type ProviderResponse =
  TextRegion[] | TranslationCandidate[] | undefined;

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
