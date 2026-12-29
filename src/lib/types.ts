import type { AchievementId } from './achievements';
import type { LanguageCode } from './languages';
import type { ProfileTag } from './tags';
import type { PostMeta } from './posts';

export type { PostMeta };

/** A box whose coordinates are fractions of the artwork image, each in 0..1. */
export type NormalizedBox = {
  x: number;
  y: number;
  width: number;
  height: number;
};

export const ROLES = ['user', 'moderator'] as const;
export type Role = (typeof ROLES)[number];

export const RESTRICTION_KINDS = ['timeout_1d', 'timeout_7d', 'ban'] as const;
export type RestrictionKind = (typeof RESTRICTION_KINDS)[number];

/** Top translation for one language, enough for a hover tooltip. */
export type TranslationPreview = {
  id: string;
  language: string;
  text: string;
};

/** A text region on one page of an artwork. `pageIndex` is 0-based. */
export type TextRegion = {
  id: string;
  illustId: string;
  pageIndex: number;
  box: NormalizedBox;
  /** Japanese source text drawn in the region. */
  original: string;
  /** Present on remote reads. Null for seeded rows. Mock submissions use `you`. */
  authorId?: string | null;
  /**
   * Top candidate per requested language. Absent when the read did not ask
   * for previews. An empty array means none of those languages has a
   * translation.
   */
  previews?: TranslationPreview[];
};

/** One translation of a region. `language` is a BCP-47 code. */
export type TranslationCandidate = {
  id: string;
  regionId: string;
  language: string;
  text: string;
  upvotes: number;
  downvotes: number;
  /** Wilson score lower bound of the eligible upvote share. */
  score: number;
  authorId: string;
  /** Public name: display name, otherwise username, otherwise `authorId`. */
  authorName: string;
  /** Present on a signed-in remote read, or on a mock read. */
  myVote?: 1 | -1 | null;
};

export type TokenRole = 'target' | 'distractor';

export type Token = {
  surface: string;
  role: TokenRole;
};

export const MODERATION_FLAGS = [
  'long_text',
  'no_translation',
  'duplicate',
] as const;

export type ModerationFlag = (typeof MODERATION_FLAGS)[number];

/** A new region. `original` is required. Translations are submitted separately. */
export type RegionDraft = {
  kind: 'region';
  illustId: string;
  pageIndex: number;
  box: NormalizedBox;
  original: string;
  flags: ModerationFlag[];
  post?: PostMeta;
};

/** A translation added to an existing region. */
export type CandidateDraft = {
  kind: 'translation';
  illustId: string;
  regionId: string;
  language: string;
  text: string;
  flags: ModerationFlag[];
};

export type TranslationDraft = RegionDraft | CandidateDraft;

/** Fields a region edit may change. At least one is required. */
export type RegionChanges = {
  original?: string;
  box?: NormalizedBox;
};

export type SubmitResult = {
  regionId: string;
  candidateId?: string;
};

export const SUBMIT_ERROR_CODES = [
  'unauthorized',
  'invalid',
  'not_found',
  'unavailable',
  'restricted',
  'forbidden',
] as const;

export type SubmitErrorCode = (typeof SUBMIT_ERROR_CODES)[number];

export type RateResult = {
  counted: boolean;
};

export const RATE_ERROR_CODES = [
  'unauthorized',
  'own_candidate',
  'rate_limited',
  'not_found',
  'unavailable',
] as const;

export type RateErrorCode = (typeof RATE_ERROR_CODES)[number];

export const MODERATION_ERROR_CODES = [
  'unauthorized',
  'forbidden',
  'has_translations',
  'not_found',
  'unsupported',
  'invalid',
  'unavailable',
] as const;

export type ModerationErrorCode = (typeof MODERATION_ERROR_CODES)[number];

export const PROFILE_ACTIVITY_LIMIT = 20;

export const PROFILE_ACTIVITY_KINDS = ['region', 'translation'] as const;
export type ProfileActivityKind = (typeof PROFILE_ACTIVITY_KINDS)[number];

export type ProfileActivity = {
  kind: ProfileActivityKind;
  id: string;
  illustId: string;
  regionId: string;
  language?: string;
  text: string;
  createdAt: string | null;
};

export const PROFILE_VISIBILITIES = ['private', 'public'] as const;
export type ProfileVisibility = (typeof PROFILE_VISIBILITIES)[number];

export type ProfileLink = {
  url: string;
  platform: string | null;
};

export type DeletedContribution = {
  kind: ProfileActivityKind;
  id: string;
  illustId: string;
  text: string;
  deletedAt: string;
  deletedBy: string;
};

export type RestrictionEvent = {
  action: string;
  until: string | null;
  createdAt: string;
  moderator: { id: string; name: string };
};

export type ProfileModeration = {
  deleted: DeletedContribution[];
  restrictions: RestrictionEvent[];
};

export type AchievementHistoryEntry = {
  level: number;
  unlockedAt: string;
  illustId: string | null;
};

export type UserAchievement = {
  id: AchievementId;
  level: number;
  history: AchievementHistoryEntry[];
};

export type UserProfile = {
  id: string;
  username: string;
  displayName: string | null;
  role: Role;
  joinedAt: string | null;
  counts: {
    regions: number;
    translations: number;
    followers: number;
    following: number;
  };
  achievements: UserAchievement[];
  tags: ProfileTag[];
  viewerFollows: boolean | null;
  restriction: { until: string } | null;
  activity: ProfileActivity[];
  bio: string | null;
  links: ProfileLink[];
  visibility: ProfileVisibility;
  hideActivity: boolean;
  activityHidden: boolean;
  moderation?: ProfileModeration;
};

export type ProfileWorksPage = {
  entries: BrowseTranslatedEntry[];
  nextCursor: string | null;
};

export type ProfileUpdate = {
  bio?: string | null;
  links?: string[];
  visibility?: ProfileVisibility;
  hideActivity?: boolean;
};

export const DISPLAY_NAME_ERROR_CODES = [
  'unauthorized',
  'forbidden',
  'invalid',
  'taken',
  'rate_limited',
  'restricted',
  'unavailable',
] as const;

export type DisplayNameErrorCode = (typeof DISPLAY_NAME_ERROR_CODES)[number];

export type DisplayNameResult = {
  displayName: string | null;
};

export const PROFILE_ERROR_CODES = [
  'unauthorized',
  'forbidden',
  'private',
  'not_found',
  'unavailable',
] as const;

export const PROFILE_UPDATE_ERROR_CODES = [
  'unauthorized',
  'forbidden',
  'invalid',
  'invalid_bio',
  'invalid_link',
  'duplicate_link',
  'too_many_links',
  'rate_limited',
  'restricted',
  'not_found',
  'unavailable',
] as const;

export type ProfileUpdateErrorCode =
  (typeof PROFILE_UPDATE_ERROR_CODES)[number];

export type ProfileErrorCode = (typeof PROFILE_ERROR_CODES)[number];

export const FOLLOW_ERROR_CODES = [
  'unauthorized',
  'forbidden',
  'private',
  'invalid',
  'too_many_follows',
  'restricted',
  'not_found',
  'unsupported',
  'unavailable',
] as const;

export type FollowErrorCode = (typeof FOLLOW_ERROR_CODES)[number];

export type FollowResult = {
  following: number;
  followers: number;
};

export const REPORT_REASONS = ['wrong', 'offensive', 'spam', 'other'] as const;
export type ReportReason = (typeof REPORT_REASONS)[number];

export const REPORT_KINDS = ['translation', 'region_edit'] as const;
export type ReportKind = (typeof REPORT_KINDS)[number];

export const REPORT_ACTIONS = [
  'resolve',
  'dismiss',
  'apply',
  'delete_target',
] as const;
export type ReportAction = (typeof REPORT_ACTIONS)[number];

export const REPORT_STATUSES = [
  'open',
  'resolved',
  'dismissed',
  'applied',
] as const;
export type ReportStatus = (typeof REPORT_STATUSES)[number];

export const REPORT_PAGE_SIZE = 20;
export const REPORT_RATE_LIMIT = 40;
export const REPORT_NOTE_MAX = 500;
export const MODERATION_LOG_PAGE_SIZE = 20;

export type ReportPerson = {
  id: string;
  name: string;
};

export type TranslationReportDraft = {
  kind: 'translation';
  candidateId: string;
  reason: ReportReason;
  note?: string;
};

export type RegionEditReportDraft = {
  kind: 'region_edit';
  regionId: string;
  original?: string;
  box?: NormalizedBox;
  note?: string;
};

export type ReportDraft = TranslationReportDraft | RegionEditReportDraft;

export type ReportRegion = {
  id: string;
  illustId: string;
  pageIndex: number;
  original: string;
  box: NormalizedBox;
  deleted: boolean;
  author: ReportPerson | null;
};

export type ReportCandidate = {
  id: string;
  language: string;
  text: string;
  deleted: boolean;
  author: ReportPerson;
};

export type Report = {
  id: string;
  kind: ReportKind;
  reason: ReportReason | null;
  note: string | null;
  createdAt: string;
  reporter: ReportPerson;
  region: ReportRegion;
  candidate: ReportCandidate | null;
  suggestedText: string | null;
  suggestedBox: NormalizedBox | null;
};

export type ReportPage = {
  reports: Report[];
  nextCursor: string | null;
};

export const MODERATION_ACTIONS = [
  'delete_region',
  'delete_candidate',
  'timeout',
  'ban',
  'lift',
  'edit_region',
  'dismiss_report',
  'resolve_report',
  'apply_report',
  'clear_profile',
] as const;
export type ModerationActionName = (typeof MODERATION_ACTIONS)[number];

export const MODERATION_TARGETS = [
  'region',
  'candidate',
  'user',
  'report',
] as const;
export type ModerationTargetName = (typeof MODERATION_TARGETS)[number];

export type ModerationLogEntry = {
  id: string;
  action: ModerationActionName;
  targetType: ModerationTargetName;
  targetId: string;
  until: string | null;
  createdAt: string;
  actor: ReportPerson;
  illustId: string | null;
  reportKind: ReportKind | null;
  targetName: string | null;
};

export type ModerationLogPage = {
  entries: ModerationLogEntry[];
  nextCursor: string | null;
};

export const REPORT_ERROR_CODES = [
  'unauthorized',
  'restricted',
  'already_reported',
  'rate_limited',
  'not_found',
  'invalid',
  'report_closed',
  'forbidden',
  'unsupported',
  'unavailable',
] as const;

export type ReportErrorCode = (typeof REPORT_ERROR_CODES)[number];

export type ReportResult = {
  id: string;
};

export const BROWSE_PAGE_SIZE = 20;
export const BROWSE_QUERY_MAX = 200;

export type BrowsePostFields = {
  illustId: string;
  post: PostMeta | null;
};

export type BrowseTranslatedEntry = BrowsePostFields & {
  languages: LanguageCode[];
  lastTranslatedAt: string;
};

export type BrowseRequestedEntry = BrowsePostFields & {
  count: number;
  hasTranslations: boolean;
};

export type BrowseTranslationEntry = BrowsePostFields & {
  candidateId: string;
  language: LanguageCode;
  text: string;
  original: string;
  authorName: string;
  createdAt: string;
};

export type BrowseRegionEntry = BrowsePostFields & {
  regionId: string;
  original: string;
  pageIndex: number;
  createdAt: string;
};

export type BrowseTranslatedPage = {
  entries: BrowseTranslatedEntry[];
  nextCursor: string | null;
};

export type BrowseRequestedPage = {
  entries: BrowseRequestedEntry[];
  nextCursor: string | null;
};

export type BrowseRecentPage = {
  entries: BrowseTranslationEntry[];
  nextCursor: string | null;
};

export type BrowseUntranslatedPage = {
  entries: BrowseRegionEntry[];
  nextCursor: string | null;
};

export const REQUEST_RATE_LIMIT = 60;

export type TranslationRequests = {
  counts: Partial<Record<LanguageCode, number>>;
  mine: LanguageCode | null;
};

/** Languages that have at least one non-deleted translation on an artwork. */
export type TranslatedIllust = {
  illustId: string;
  languages: LanguageCode[];
};

export const REQUEST_ERROR_CODES = [
  'unauthorized',
  'invalid_language',
  'rate_limited',
  'unavailable',
] as const;

export type RequestErrorCode = (typeof REQUEST_ERROR_CODES)[number];

export type Result<T, E extends string = string> =
  { ok: true; value: T } | { ok: false; error: E };

export type KnowledgeEntry = {
  text: string;
  seen: number;
  correct: number;
};

/** Placeholder shape until step 13 defines how knowledge is tracked. */
export type UserKnowledge = {
  entries: KnowledgeEntry[];
};
