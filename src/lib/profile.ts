import { isRecord, oneOf, parseRole } from './guards';
import {
  PROFILE_ACTIVITY_KINDS,
  type ProfileActivity,
  type UserProfile,
} from './types';

function parseActivity(value: unknown): ProfileActivity | null {
  if (!isRecord(value)) {
    return null;
  }
  if (
    !oneOf(PROFILE_ACTIVITY_KINDS, value.kind) ||
    typeof value.id !== 'string' ||
    typeof value.illustId !== 'string' ||
    typeof value.regionId !== 'string' ||
    typeof value.text !== 'string' ||
    (value.createdAt !== null && typeof value.createdAt !== 'string') ||
    (value.language !== undefined && typeof value.language !== 'string')
  ) {
    return null;
  }

  return {
    kind: value.kind,
    id: value.id,
    illustId: value.illustId,
    regionId: value.regionId,
    ...(typeof value.language === 'string' ? { language: value.language } : {}),
    text: value.text,
    createdAt: value.createdAt,
  };
}

export function parseUserProfile(value: unknown): UserProfile | null {
  if (!isRecord(value) || !isRecord(value.counts)) {
    return null;
  }
  if (
    typeof value.id !== 'string' ||
    typeof value.username !== 'string' ||
    (value.displayName !== null && typeof value.displayName !== 'string') ||
    (value.joinedAt !== null && typeof value.joinedAt !== 'string') ||
    typeof value.counts.regions !== 'number' ||
    typeof value.counts.translations !== 'number' ||
    !Array.isArray(value.activity)
  ) {
    return null;
  }

  let restriction: { until: string } | null = null;
  if (value.restriction !== null) {
    if (
      !isRecord(value.restriction) ||
      typeof value.restriction.until !== 'string'
    ) {
      return null;
    }
    restriction = { until: value.restriction.until };
  }

  const activity: ProfileActivity[] = [];
  for (const entry of value.activity) {
    const parsed = parseActivity(entry);
    if (!parsed) {
      return null;
    }
    activity.push(parsed);
  }

  return {
    id: value.id,
    username: value.username,
    displayName: value.displayName,
    role: parseRole(value.role),
    joinedAt: value.joinedAt,
    counts: {
      regions: value.counts.regions,
      translations: value.counts.translations,
    },
    restriction,
    activity,
  };
}
