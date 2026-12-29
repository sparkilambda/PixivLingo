import { oneOf } from './guards';

export const ACHIEVEMENT_IDS = ['translations', 'regions'] as const;

export type AchievementId = (typeof ACHIEVEMENT_IDS)[number];

export type AchievementDefinition = {
  id: AchievementId;
  title: string;
  description: string;
  letter: string;
  levels: readonly number[];
};

export const ACHIEVEMENTS: readonly AchievementDefinition[] = [
  {
    id: 'translations',
    title: 'Translator',
    description: 'Added translations.',
    letter: 'T',
    levels: [1, 10, 50, 100, 500, 1000],
  },
  {
    id: 'regions',
    title: 'Region finder',
    description: 'Marked text regions on artwork.',
    letter: 'R',
    levels: [1, 10, 50, 100, 500],
  },
];

export function isAchievementId(value: unknown): value is AchievementId {
  return oneOf(ACHIEVEMENT_IDS, value);
}

export function achievementById(
  id: AchievementId,
): AchievementDefinition | undefined {
  return ACHIEVEMENTS.find((entry) => entry.id === id);
}

/** 1-based levels reached by a contribution count. */
export function levelsReached(
  definition: AchievementDefinition,
  count: number,
): number[] {
  const reached: number[] = [];
  for (const [index, threshold] of definition.levels.entries()) {
    if (count >= threshold) {
      reached.push(index + 1);
    }
  }
  return reached;
}

export function highestLevel(
  definition: AchievementDefinition,
  count: number,
): number {
  const reached = levelsReached(definition, count);
  return reached[reached.length - 1] ?? 0;
}
