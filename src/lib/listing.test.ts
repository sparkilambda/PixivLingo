import { describe, expect, it } from 'vitest';
import { parseTranslatedIllustList, parseTranslatedIllusts } from './listing';

describe('parseTranslatedIllusts', () => {
  it('keeps catalogue languages and drops unknown codes', () => {
    expect(
      parseTranslatedIllusts({
        illusts: [
          { illustId: '111', languages: ['en', 'ja', 'es', 'en'] },
          { illustId: '333', languages: ['pt'] },
        ],
      }),
    ).toEqual([
      { illustId: '111', languages: ['en', 'es'] },
      { illustId: '333', languages: ['pt'] },
    ]);
  });

  it('rejects a missing list or a malformed entry', () => {
    expect(parseTranslatedIllusts({ illusts: 'nope' })).toBeNull();
    expect(
      parseTranslatedIllusts({
        illusts: [{ illustId: 111, languages: ['en'] }],
      }),
    ).toBeNull();
  });
});

describe('parseTranslatedIllustList', () => {
  it('reads the provider list and drops unknown language codes', () => {
    expect(
      parseTranslatedIllustList([{ illustId: '111', languages: ['en', 'ja'] }]),
    ).toEqual([{ illustId: '111', languages: ['en'] }]);
  });

  it('rejects a Worker envelope or a malformed entry', () => {
    expect(parseTranslatedIllustList({ illusts: [] })).toBeNull();
    expect(
      parseTranslatedIllustList([{ illustId: 111, languages: ['en'] }]),
    ).toBeNull();
  });
});
