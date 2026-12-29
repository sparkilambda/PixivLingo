import { oneOf } from './guards';
import type { Role } from './types';

export const PROFILE_TAGS = ['moderator'] as const;

export type ProfileTag = (typeof PROFILE_TAGS)[number];

const LABELS: Record<ProfileTag, string> = {
  moderator: 'Moderator',
};

export function isProfileTag(value: unknown): value is ProfileTag {
  return oneOf(PROFILE_TAGS, value);
}

/** Tags come from the account role. They are not achievements. */
export function deriveTags(role: Role): ProfileTag[] {
  if (role === 'moderator') {
    return ['moderator'];
  }
  return [];
}

export function tagLabel(tag: ProfileTag): string {
  return LABELS[tag];
}
