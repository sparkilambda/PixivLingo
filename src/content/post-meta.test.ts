import { describe, expect, it } from 'vitest';
import { readPostMeta } from './post-meta';

function docFrom(html: string): Document {
  return new DOMParser().parseFromString(html, 'text/html');
}

describe('readPostMeta', () => {
  it('reads the title, artist name, and R-18 tag from fixture markup', () => {
    const doc = docFrom(`<!doctype html>
      <html>
        <body>
          <h1>Fixture morning</h1>
          <a href="/en/users/99">Fixture artist A</a>
          <a href="/en/tags/R-18">R-18</a>
        </body>
      </html>`);
    expect(readPostMeta(doc)).toEqual({
      title: 'Fixture morning',
      artistName: 'Fixture artist A',
      r18: true,
    });
  });

  it('returns null when the title or artist is missing', () => {
    const doc = docFrom(`<!doctype html>
      <html>
        <body>
          <h1>Fixture morning</h1>
        </body>
      </html>`);
    expect(readPostMeta(doc)).toBeNull();
  });

  it('treats a page without an R-18 tag as not R-18', () => {
    const doc = docFrom(`<!doctype html>
      <html>
        <body>
          <h1>Fixture three pages</h1>
          <a href="https://www.pixiv.net/en/users/12">Fixture artist B</a>
        </body>
      </html>`);
    expect(readPostMeta(doc)).toEqual({
      title: 'Fixture three pages',
      artistName: 'Fixture artist B',
      r18: false,
    });
  });
});
