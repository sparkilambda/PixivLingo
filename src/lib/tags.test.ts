import { describe, expect, it } from 'vitest';
import { deriveTags, isProfileTag, tagLabel } from './tags';

describe('deriveTags', () => {
  it('returns no tags for a normal user', () => {
    expect(deriveTags('user')).toEqual([]);
  });

  it('returns the moderator tag for a moderator', () => {
    expect(deriveTags('moderator')).toEqual(['moderator']);
  });
});

describe('tagLabel', () => {
  it('returns the display text for each tag', () => {
    expect(tagLabel('moderator')).toBe('Moderator');
    expect(isProfileTag('moderator')).toBe(true);
    expect(isProfileTag('admin')).toBe(false);
  });
});
