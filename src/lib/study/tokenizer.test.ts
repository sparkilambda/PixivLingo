import { describe, expect, it } from 'vitest';
import { annotateWords, wordTokenizer } from './tokenizer';

describe('wordTokenizer', () => {
  it('drops punctuation', () => {
    expect(
      wordTokenizer.tokenize('Good morning, the weather is nice today.', 'en'),
    ).toEqual(['Good', 'morning', 'the', 'weather', 'is', 'nice', 'today']);
  });

  it('keeps apostrophes and hyphens inside words', () => {
    expect(wordTokenizer.tokenize("don't stop, well-known", 'en')).toEqual([
      "don't",
      'stop',
      'well-known',
    ]);
    expect(wordTokenizer.tokenize('don’t', 'en')).toEqual(['don’t']);
  });

  it('returns no words for punctuation-only text', () => {
    expect(wordTokenizer.tokenize('...!? ', 'en')).toEqual([]);
  });

  it('splits a language without spaces into words', () => {
    expect(wordTokenizer.tokenize('你好世界', 'zh').length).toBeGreaterThan(1);
  });

  it('attaches surrounding punctuation to each word for display', () => {
    expect(
      annotateWords('Good morning, the weather is nice today.').map(
        (word) => word.display,
      ),
    ).toEqual(['Good', 'morning,', 'the', 'weather', 'is', 'nice', 'today.']);
    expect(annotateWords('[placeholder] Page 1')[0]?.display).toBe(
      '[placeholder]',
    );
  });
});
