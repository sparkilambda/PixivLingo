import { describe, expect, it } from 'vitest';
import { wordTokenizer } from './tokenizer';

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
});
