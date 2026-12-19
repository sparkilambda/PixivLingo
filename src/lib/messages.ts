import { browser } from 'wxt/browser';
import type { TranslationProvider } from './provider/types';
import type { TextRegion } from './types';

export type GetRegionsRequest = {
  type: 'getRegions';
  illustId: string;
};

export function isGetRegionsRequest(
  message: unknown,
): message is GetRegionsRequest {
  if (typeof message !== 'object' || message === null) {
    return false;
  }

  const candidate = message as { type?: unknown; illustId?: unknown };
  return (
    candidate.type === 'getRegions' && typeof candidate.illustId === 'string'
  );
}

/** Handle a content-script message. Unknown messages are ignored. */
export async function handleMessage(
  provider: TranslationProvider,
  message: unknown,
): Promise<TextRegion[] | undefined> {
  if (!isGetRegionsRequest(message)) {
    return undefined;
  }

  return provider.getRegions(message.illustId);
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
