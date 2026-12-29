import { oneOf } from './guards';
import type { Role } from './types';

export const BADGE_IDS = [
  'moderator',
  'first_region',
  'first_translation',
  'translations_10',
  'translations_50',
  'translations_100',
  'translations_500',
  'translations_1000',
] as const;

export type BadgeId = (typeof BADGE_IDS)[number];

const MILESTONES: { count: number; id: BadgeId }[] = [
  { count: 1000, id: 'translations_1000' },
  { count: 500, id: 'translations_500' },
  { count: 100, id: 'translations_100' },
  { count: 50, id: 'translations_50' },
  { count: 10, id: 'translations_10' },
];

const LABELS: Record<BadgeId, string> = {
  moderator: 'Moderator',
  first_region: 'First region',
  first_translation: 'First translation',
  translations_10: '10 translations',
  translations_50: '50 translations',
  translations_100: '100 translations',
  translations_500: '500 translations',
  translations_1000: '1000 translations',
};

export function isBadgeId(value: unknown): value is BadgeId {
  return oneOf(BADGE_IDS, value);
}

/** Badges from role and undeleted contribution counts. Nobody awards these by hand. */
export function deriveBadges(input: {
  role: Role;
  regions: number;
  translations: number;
}): BadgeId[] {
  const badges: BadgeId[] = [];
  if (input.role === 'moderator') {
    badges.push('moderator');
  }
  if (input.regions >= 1) {
    badges.push('first_region');
  }
  if (input.translations >= 1) {
    badges.push('first_translation');
  }
  for (const milestone of MILESTONES) {
    if (input.translations >= milestone.count) {
      badges.push(milestone.id);
      break;
    }
  }
  return badges;
}

export function badgeLabel(id: BadgeId): string {
  return LABELS[id];
}
