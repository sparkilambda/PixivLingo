import type { Tokenizer } from './types';

const WORD = /[\p{L}\p{M}\p{N}]+(?:['’-][\p{L}\p{M}\p{N}]+)*/gu;

export type AnnotatedWord = {
  surface: string;
  display: string;
};

function symbolsOnly(chunk: string): string {
  return chunk.replace(/\s+/g, '');
}

/** Drops punctuation and keeps words such as "don't" and "well-known" whole. */
export const wordTokenizer: Tokenizer = {
  tokenize(text: string): string[] {
    return text.match(WORD) ?? [];
  },
};

/**
 * Same words as `tokenize`, with the original punctuation attached for display.
 * Spaces stay out of the display string.
 */
export function annotateWords(text: string): AnnotatedWord[] {
  const matches = [...text.matchAll(WORD)];
  return matches.map((match, index) => {
    const start = match.index ?? 0;
    const end = start + match[0].length;
    const leading = index === 0 ? symbolsOnly(text.slice(0, start)) : '';
    const nextStart =
      index === matches.length - 1
        ? text.length
        : (matches[index + 1]!.index ?? text.length);
    const trailing = symbolsOnly(text.slice(end, nextStart));
    return {
      surface: match[0],
      display: `${leading}${match[0]}${trailing}`,
    };
  });
}
