import { describe, expect, it } from 'vitest';
import { handleMessage, isGetRegionsRequest } from './messages';
import { MockProvider } from './provider/mock';

describe('isGetRegionsRequest', () => {
  it('accepts a getRegions message with an illust id', () => {
    expect(isGetRegionsRequest({ type: 'getRegions', illustId: '111' })).toBe(
      true,
    );
  });

  it('rejects unknown or incomplete messages', () => {
    expect(isGetRegionsRequest(null)).toBe(false);
    expect(isGetRegionsRequest({ type: 'getTranslations' })).toBe(false);
    expect(isGetRegionsRequest({ type: 'getRegions' })).toBe(false);
    expect(isGetRegionsRequest({ type: 'getRegions', illustId: 111 })).toBe(
      false,
    );
  });
});

describe('handleMessage', () => {
  const provider = new MockProvider();

  it('returns fixture regions for a known artwork', async () => {
    const regions = await handleMessage(provider, {
      type: 'getRegions',
      illustId: '111',
    });

    expect(regions?.map((region) => region.id)).toEqual(['111-r1']);
  });

  it('returns an empty list for an unknown artwork', async () => {
    expect(
      await handleMessage(provider, {
        type: 'getRegions',
        illustId: 'missing',
      }),
    ).toEqual([]);
  });

  it('ignores an unknown message', async () => {
    expect(await handleMessage(provider, { type: 'ping' })).toBeUndefined();
  });
});
