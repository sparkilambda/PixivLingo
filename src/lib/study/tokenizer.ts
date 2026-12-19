import type { Tokenizer } from './types';

const WORD = /[\p{L}\p{M}\p{N}]+(?:['’-][\p{L}\p{M}\p{N}]+)*/gu;

/** Drops punctuation and keeps words such as "don't" and "well-known" whole. */
export const wordTokenizer: Tokenizer = {
  tokenize(text: string): string[] {
    return text.match(WORD) ?? [];
  },
};
