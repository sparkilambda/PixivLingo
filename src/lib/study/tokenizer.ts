import type { Tokenizer } from './types';

const WORD = /[\p{L}\p{M}\p{N}]+(?:['’-][\p{L}\p{M}\p{N}]+)*/gu;
const JOINER = /^['’-]$/u;

export type AnnotatedWord = {
  surface: string;
  display: string;
};

type WordSpan = {
  surface: string;
  start: number;
  end: number;
};

function symbolsOnly(chunk: string): string {
  return chunk.replace(/\s+/g, '');
}

function regexSpans(text: string): WordSpan[] {
  return [...text.matchAll(WORD)].map((match) => {
    const start = match.index ?? 0;
    return { surface: match[0], start, end: start + match[0].length };
  });
}

function segmenterSpans(text: string, language: string): WordSpan[] | null {
  if (typeof Intl.Segmenter !== 'function') {
    return null;
  }

  try {
    const parts = [
      ...new Intl.Segmenter(language || undefined, {
        granularity: 'word',
      }).segment(text),
    ];
    const spans: WordSpan[] = [];
    let index = 0;
    while (index < parts.length) {
      const part = parts[index];
      if (!part?.isWordLike) {
        index += 1;
        continue;
      }

      const start = part.index;
      let end = part.index + part.segment.length;
      while (index + 2 < parts.length) {
        const joiner = parts[index + 1];
        const next = parts[index + 2];
        if (
          !joiner ||
          !next?.isWordLike ||
          !JOINER.test(joiner.segment) ||
          joiner.index !== end
        ) {
          break;
        }
        end = next.index + next.segment.length;
        index += 2;
      }

      spans.push({ surface: text.slice(start, end), start, end });
      index += 1;
    }
    return spans;
  } catch {
    return null;
  }
}

function wordSpans(text: string, language: string): WordSpan[] {
  return segmenterSpans(text, language) ?? regexSpans(text);
}

/** Drops punctuation and keeps words such as "don't" and "well-known" whole. */
export const wordTokenizer: Tokenizer = {
  tokenize(text: string, language: string): string[] {
    return wordSpans(text, language).map((span) => span.surface);
  },
};

/**
 * Same words as `tokenize`, with the original punctuation attached for display.
 * Spaces stay out of the display string.
 */
export function annotateWords(text: string, language = 'en'): AnnotatedWord[] {
  const spans = wordSpans(text, language);
  return spans.map((span, index) => {
    const leading = index === 0 ? symbolsOnly(text.slice(0, span.start)) : '';
    const nextStart =
      index === spans.length - 1
        ? text.length
        : (spans[index + 1]?.start ?? text.length);
    const trailing = symbolsOnly(text.slice(span.end, nextStart));
    return {
      surface: span.surface,
      display: `${leading}${span.surface}${trailing}`,
    };
  });
}
