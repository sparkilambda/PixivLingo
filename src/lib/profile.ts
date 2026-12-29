import { isBadgeId, type BadgeId } from './badges';
import { isRecord, oneOf, parseRole } from './guards';
import { isProfileTag, type ProfileTag } from './tags';
import {
  PROFILE_ACTIVITY_KINDS,
  PROFILE_VISIBILITIES,
  type DeletedContribution,
  type ProfileActivity,
  type ProfileLink,
  type ProfileModeration,
  type RestrictionEvent,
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

function parseLink(value: unknown): ProfileLink | null {
  if (!isRecord(value) || typeof value.url !== 'string') {
    return null;
  }
  if (value.platform !== null && typeof value.platform !== 'string') {
    return null;
  }
  return { url: value.url, platform: value.platform };
}

function parseDeleted(value: unknown): DeletedContribution | null {
  if (!isRecord(value)) {
    return null;
  }
  if (
    !oneOf(PROFILE_ACTIVITY_KINDS, value.kind) ||
    typeof value.id !== 'string' ||
    typeof value.illustId !== 'string' ||
    typeof value.text !== 'string' ||
    typeof value.deletedAt !== 'string' ||
    typeof value.deletedBy !== 'string'
  ) {
    return null;
  }
  return {
    kind: value.kind,
    id: value.id,
    illustId: value.illustId,
    text: value.text,
    deletedAt: value.deletedAt,
    deletedBy: value.deletedBy,
  };
}

function parseRestrictionEvent(value: unknown): RestrictionEvent | null {
  if (!isRecord(value) || !isRecord(value.moderator)) {
    return null;
  }
  if (
    typeof value.action !== 'string' ||
    (value.until !== null && typeof value.until !== 'string') ||
    typeof value.createdAt !== 'string' ||
    typeof value.moderator.id !== 'string' ||
    typeof value.moderator.name !== 'string'
  ) {
    return null;
  }
  return {
    action: value.action,
    until: value.until,
    createdAt: value.createdAt,
    moderator: { id: value.moderator.id, name: value.moderator.name },
  };
}

function parseModeration(value: unknown): ProfileModeration | null {
  if (!isRecord(value) || !Array.isArray(value.deleted)) {
    return null;
  }
  if (!Array.isArray(value.restrictions)) {
    return null;
  }
  const deleted: DeletedContribution[] = [];
  for (const entry of value.deleted) {
    const parsed = parseDeleted(entry);
    if (!parsed) {
      return null;
    }
    deleted.push(parsed);
  }
  const restrictions: RestrictionEvent[] = [];
  for (const entry of value.restrictions) {
    const parsed = parseRestrictionEvent(entry);
    if (!parsed) {
      return null;
    }
    restrictions.push(parsed);
  }
  return { deleted, restrictions };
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
    typeof value.counts.followers !== 'number' ||
    typeof value.counts.following !== 'number' ||
    !Array.isArray(value.badges) ||
    !Array.isArray(value.tags) ||
    (value.viewerFollows !== null &&
      typeof value.viewerFollows !== 'boolean') ||
    !Array.isArray(value.activity) ||
    (value.bio !== null && typeof value.bio !== 'string') ||
    !Array.isArray(value.links) ||
    !oneOf(PROFILE_VISIBILITIES, value.visibility) ||
    typeof value.hideActivity !== 'boolean' ||
    typeof value.activityHidden !== 'boolean'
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

  const badges: BadgeId[] = [];
  for (const entry of value.badges) {
    if (!isBadgeId(entry)) {
      return null;
    }
    badges.push(entry);
  }

  const tags: ProfileTag[] = [];
  for (const entry of value.tags) {
    if (!isProfileTag(entry)) {
      return null;
    }
    tags.push(entry);
  }

  const activity: ProfileActivity[] = [];
  for (const entry of value.activity) {
    const parsed = parseActivity(entry);
    if (!parsed) {
      return null;
    }
    activity.push(parsed);
  }

  const links: ProfileLink[] = [];
  for (const entry of value.links) {
    const parsed = parseLink(entry);
    if (!parsed) {
      return null;
    }
    links.push(parsed);
  }

  let moderation: ProfileModeration | undefined;
  if (value.moderation !== undefined) {
    const parsed = parseModeration(value.moderation);
    if (!parsed) {
      return null;
    }
    moderation = parsed;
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
      followers: value.counts.followers,
      following: value.counts.following,
    },
    badges,
    tags,
    viewerFollows: value.viewerFollows,
    restriction,
    activity,
    bio: value.bio,
    links,
    visibility: value.visibility,
    hideActivity: value.hideActivity,
    activityHidden: value.activityHidden,
    ...(moderation ? { moderation } : {}),
  };
}
