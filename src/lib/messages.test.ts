import { describe, expect, it } from 'vitest';
import {
  handleMessage,
  isGetRegionsRequest,
  isGetTranslationsRequest,
  isRateRequest,
} from './messages';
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

describe('isGetTranslationsRequest', () => {
  it('accepts a getTranslations message with illust and region ids', () => {
    expect(
      isGetTranslationsRequest({
        type: 'getTranslations',
        illustId: '111',
        regionId: '111-r1',
      }),
    ).toBe(true);
  });

  it('rejects unknown or incomplete messages', () => {
    expect(isGetTranslationsRequest(null)).toBe(false);
    expect(
      isGetTranslationsRequest({ type: 'getTranslations', illustId: '111' }),
    ).toBe(false);
    expect(
      isGetTranslationsRequest({
        type: 'getTranslations',
        illustId: '111',
        regionId: 1,
      }),
    ).toBe(false);
  });
});

describe('isRateRequest', () => {
  it('accepts an up or down vote', () => {
    expect(
      isRateRequest({ type: 'rate', candidateId: '111-c-en', value: 1 }),
    ).toBe(true);
    expect(
      isRateRequest({ type: 'rate', candidateId: '111-c-en', value: -1 }),
    ).toBe(true);
  });

  it('rejects unknown or incomplete messages', () => {
    expect(isRateRequest(null)).toBe(false);
    expect(isRateRequest({ type: 'rate', candidateId: '111-c-en' })).toBe(
      false,
    );
    expect(
      isRateRequest({ type: 'rate', candidateId: '111-c-en', value: 0 }),
    ).toBe(false);
  });
});

describe('handleMessage', () => {
  const provider = new MockProvider();

  it('returns fixture regions for a known artwork', async () => {
    const regions = await handleMessage(provider, {
      type: 'getRegions',
      illustId: '111',
    });

    expect(regions).toEqual([expect.objectContaining({ id: '111-r1' })]);
  });

  it('returns an empty list for an unknown artwork', async () => {
    expect(
      await handleMessage(provider, {
        type: 'getRegions',
        illustId: 'missing',
      }),
    ).toEqual([]);
  });

  it('returns fixture translations for a known region', async () => {
    const translations = await handleMessage(provider, {
      type: 'getTranslations',
      illustId: '111',
      regionId: '111-r1',
    });

    expect(translations).toEqual([
      expect.objectContaining({ text: 'Hello' }),
      expect.objectContaining({ text: 'Olá' }),
      expect.objectContaining({ text: 'Hola' }),
    ]);
  });

  it('returns an empty list for an unknown region', async () => {
    expect(
      await handleMessage(provider, {
        type: 'getTranslations',
        illustId: '111',
        regionId: 'missing',
      }),
    ).toEqual([]);
  });

  it('forwards a vote to the provider', async () => {
    expect(
      await handleMessage(provider, {
        type: 'rate',
        candidateId: '111-c-en',
        value: 1,
      }),
    ).toBeUndefined();
  });

  it('ignores an unknown message', async () => {
    expect(await handleMessage(provider, { type: 'ping' })).toBeUndefined();
  });
});
