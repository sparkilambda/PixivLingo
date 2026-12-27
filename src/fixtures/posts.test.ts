import { describe, expect, it } from 'vitest';
import { FIXTURE_MARKER, fixturePosts, type FixturePost } from './posts';

function postById(illustId: string): FixturePost {
  const post = fixturePosts.find((entry) => entry.illustId === illustId);
  if (!post) {
    throw new Error(`missing fixture post ${illustId}`);
  }
  return post;
}

function languagesFor(post: FixturePost, regionId: string): Set<string> {
  return new Set(
    post.candidates
      .filter((candidate) => candidate.regionId === regionId)
      .map((candidate) => candidate.language),
  );
}

function boxInsideUnitSquare(box: {
  x: number;
  y: number;
  width: number;
  height: number;
}): boolean {
  return (
    box.x >= 0 &&
    box.y >= 0 &&
    box.width >= 0 &&
    box.height >= 0 &&
    box.x + box.width <= 1 &&
    box.y + box.height <= 1
  );
}

describe('fixture posts', () => {
  it('stamps every fixture post with the bundle marker', () => {
    expect(FIXTURE_MARKER.length).toBeGreaterThan(0);
    for (const post of fixturePosts) {
      expect(post.marker).toBe(FIXTURE_MARKER);
    }
  });

  it('uses unique post, region, and candidate ids', () => {
    const postIds = fixturePosts.map((post) => post.illustId);
    const regionIds = fixturePosts.flatMap((post) =>
      post.regions.map((region) => region.id),
    );
    const candidateIds = fixturePosts.flatMap((post) =>
      post.candidates.map((candidate) => candidate.id),
    );

    expect(new Set(postIds).size).toBe(postIds.length);
    expect(new Set(regionIds).size).toBe(regionIds.length);
    expect(new Set(candidateIds).size).toBe(candidateIds.length);
  });

  it('keeps every box inside the unit square', () => {
    for (const post of fixturePosts) {
      for (const region of post.regions) {
        expect(boxInsideUnitSquare(region.box)).toBe(true);
      }
    }
  });

  it('keeps each pageIndex below the post page count', () => {
    for (const post of fixturePosts) {
      for (const region of post.regions) {
        expect(region.pageIndex).toBeGreaterThanOrEqual(0);
        expect(region.pageIndex).toBeLessThan(post.pageCount);
        expect(region.illustId).toBe(post.illustId);
      }
    }
  });

  it('points every candidate at a region in the same post', () => {
    for (const post of fixturePosts) {
      const regionIds = new Set(post.regions.map((region) => region.id));
      for (const candidate of post.candidates) {
        expect(regionIds.has(candidate.regionId)).toBe(true);
      }
    }
  });

  it('gives at least one region two or more languages', () => {
    const multilingual = fixturePosts.some((post) =>
      post.regions.some((region) => languagesFor(post, region.id).size >= 2),
    );

    expect(multilingual).toBe(true);
  });

  it('saves fixture post metadata and marks one post R-18', () => {
    expect(postById('111').post.r18).toBe(false);
    expect(postById('127177883').post.r18).toBe(true);
    for (const post of fixturePosts) {
      expect(post.post.title.length).toBeGreaterThan(0);
      expect(post.post.artistName.length).toBeGreaterThan(0);
    }
  });

  it('includes multi-page posts 333 and 127177883', () => {
    expect(postById('333').pageCount).toBeGreaterThan(1);
    expect(postById('127177883').pageCount).toBeGreaterThan(1);
  });

  it('places regions on both pages of 127177883', () => {
    const pages = new Set(
      postById('127177883').regions.map((region) => region.pageIndex),
    );

    expect(pages.has(0)).toBe(true);
    expect(pages.has(1)).toBe(true);
  });

  it('includes the language fallback cases on post 333', () => {
    const post = postById('333');

    expect(languagesFor(post, '333-r1').has('en')).toBe(true);
    expect(languagesFor(post, '333-r1').has('es')).toBe(false);
    expect([...languagesFor(post, '333-r3')]).toEqual(['pt']);

    const tiedEnglish = post.candidates.filter(
      (candidate) =>
        candidate.regionId === '333-r2' && candidate.language === 'en',
    );
    expect(tiedEnglish).toHaveLength(2);
    expect(tiedEnglish[0]?.upvotes).toBe(tiedEnglish[1]?.upvotes);
    expect(tiedEnglish[0]?.downvotes).toBe(tiedEnglish[1]?.downvotes);
    expect(tiedEnglish[0]?.score).toBe(tiedEnglish[1]?.score);
  });
});
