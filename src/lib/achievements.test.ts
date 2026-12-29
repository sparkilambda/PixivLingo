import { describe, expect, it } from 'vitest';
import {
  ACHIEVEMENT_IDS,
  ACHIEVEMENTS,
  achievementById,
  highestLevel,
  isAchievementId,
  levelsReached,
} from './achievements';

describe('achievement catalogue', () => {
  it('lists unique ids with ascending levels and a letter', () => {
    const ids = ACHIEVEMENTS.map((entry) => entry.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toEqual([...ACHIEVEMENT_IDS]);
    for (const entry of ACHIEVEMENTS) {
      expect(entry.letter).toHaveLength(1);
      expect(entry.levels.length).toBeGreaterThan(0);
      for (let index = 1; index < entry.levels.length; index += 1) {
        expect(entry.levels[index]).toBeGreaterThan(
          entry.levels[index - 1] ?? 0,
        );
      }
    }
  });
});

describe('levelsReached', () => {
  it('returns no levels below the first threshold', () => {
    const translator = achievementById('translations');
    expect(translator).toBeDefined();
    if (!translator) {
      return;
    }
    expect(levelsReached(translator, 0)).toEqual([]);
    expect(highestLevel(translator, 0)).toBe(0);
  });

  it('returns every level the count has reached', () => {
    const translator = achievementById('translations');
    const finder = achievementById('regions');
    expect(translator).toBeDefined();
    expect(finder).toBeDefined();
    if (!translator || !finder) {
      return;
    }
    expect(levelsReached(translator, 1)).toEqual([1]);
    expect(levelsReached(translator, 9)).toEqual([1]);
    expect(levelsReached(translator, 10)).toEqual([1, 2]);
    expect(highestLevel(translator, 49)).toBe(2);
    expect(highestLevel(translator, 1000)).toBe(6);
    expect(levelsReached(finder, 500)).toEqual([1, 2, 3, 4, 5]);
    expect(isAchievementId('translations')).toBe(true);
    expect(isAchievementId('moderator')).toBe(false);
  });
});
