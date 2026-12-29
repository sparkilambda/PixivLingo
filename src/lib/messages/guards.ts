import {
  isRecord,
  oneOf,
  parseBoxInRange,
  parseNormalizedBox,
} from '../guards';
import { isLanguageCode } from '../languages';
import { parsePostMeta } from '../posts';
import {
  MODERATION_FLAGS,
  PROFILE_VISIBILITIES,
  RESTRICTION_KINDS,
  type ModerationFlag,
  type ProfileUpdate,
  REPORT_ACTIONS,
  type RegionChanges,
  type ReportDraft,
  type RestrictionKind,
  type TranslationDraft,
} from '../types';
import { LISTING_BATCH_MAX } from '../listing';
import { parseReportDraft } from '../reports';
import type {
  AuthGetSessionRequest,
  AuthSignInRequest,
  AuthSignOutRequest,
  AuthSignUpRequest,
  DeleteCandidateRequest,
  DeleteRegionRequest,
  EditRegionRequest,
  CreateReportRequest,
  ClearProfileRequest,
  SetFollowRequest,
  GetProfileRequest,
  GetRegionsRequest,
  ListProfileWorksRequest,
  GetRequestsRequest,
  GetTranslatedIllustsRequest,
  GetTranslationsRequest,
  ListModerationLogRequest,
  ListReportsRequest,
  OpenProfileRequest,
  RateRequest,
  ResolveReportRequest,
  RestrictUserRequest,
  SetDisplayNameRequest,
  SetRequestRequest,
  UpdateProfileRequest,
  SubmitRequest,
  BrowseRecentRequest,
  BrowseRequestedRequest,
  BrowseTranslatedRequest,
  BrowseUntranslatedRequest,
} from './protocol';

export function isGetRegionsRequest(
  message: unknown,
): message is GetRegionsRequest {
  if (!isRecord(message)) {
    return false;
  }

  return (
    message.type === 'getRegions' &&
    typeof message.illustId === 'string' &&
    Array.isArray(message.languages) &&
    message.languages.every((entry) => typeof entry === 'string')
  );
}

export function isGetTranslationsRequest(
  message: unknown,
): message is GetTranslationsRequest {
  if (!isRecord(message)) {
    return false;
  }

  return (
    message.type === 'getTranslations' &&
    typeof message.illustId === 'string' &&
    typeof message.regionId === 'string'
  );
}

export function isAuthSignInRequest(
  message: unknown,
): message is AuthSignInRequest {
  if (!isRecord(message)) {
    return false;
  }

  return (
    message.type === 'authSignIn' &&
    typeof message.username === 'string' &&
    typeof message.password === 'string'
  );
}

export function isAuthSignUpRequest(
  message: unknown,
): message is AuthSignUpRequest {
  if (!isRecord(message)) {
    return false;
  }

  return (
    message.type === 'authSignUp' &&
    typeof message.username === 'string' &&
    typeof message.email === 'string' &&
    typeof message.password === 'string'
  );
}

export function isAuthSignOutRequest(
  message: unknown,
): message is AuthSignOutRequest {
  return isRecord(message) && message.type === 'authSignOut';
}

export function isAuthGetSessionRequest(
  message: unknown,
): message is AuthGetSessionRequest {
  return isRecord(message) && message.type === 'authGetSession';
}

function isModerationFlag(value: unknown): value is ModerationFlag {
  return oneOf(MODERATION_FLAGS, value);
}

function isFlags(value: unknown): value is ModerationFlag[] {
  return Array.isArray(value) && value.every(isModerationFlag);
}

function isTranslationDraft(value: unknown): value is TranslationDraft {
  if (!isRecord(value) || !isFlags(value.flags)) {
    return false;
  }

  if (value.kind === 'region') {
    if (
      typeof value.illustId !== 'string' ||
      typeof value.pageIndex !== 'number' ||
      parseNormalizedBox(value.box) === null ||
      typeof value.original !== 'string'
    ) {
      return false;
    }
    return (
      value.translation === undefined &&
      (value.post === undefined || parsePostMeta(value.post) !== null)
    );
  }

  if (value.kind === 'translation') {
    return (
      typeof value.illustId === 'string' &&
      typeof value.regionId === 'string' &&
      typeof value.language === 'string' &&
      typeof value.text === 'string'
    );
  }

  return false;
}

export function isSubmitRequest(message: unknown): message is SubmitRequest {
  if (!isRecord(message)) {
    return false;
  }

  return message.type === 'submit' && isTranslationDraft(message.draft);
}

export function isRateRequest(message: unknown): message is RateRequest {
  if (!isRecord(message)) {
    return false;
  }

  return (
    message.type === 'rate' &&
    typeof message.candidateId === 'string' &&
    (message.value === 1 || message.value === -1 || message.value === null)
  );
}

function isRestrictionKind(value: unknown): value is RestrictionKind {
  return oneOf(RESTRICTION_KINDS, value);
}

export function isDeleteRegionRequest(
  message: unknown,
): message is DeleteRegionRequest {
  if (!isRecord(message)) {
    return false;
  }

  return (
    message.type === 'deleteRegion' &&
    typeof message.illustId === 'string' &&
    typeof message.regionId === 'string'
  );
}

function isRegionChanges(value: unknown): value is RegionChanges {
  if (!isRecord(value)) {
    return false;
  }

  const hasOriginal = 'original' in value;
  const hasBox = 'box' in value;
  if (!hasOriginal && !hasBox) {
    return false;
  }
  if (hasOriginal && typeof value.original !== 'string') {
    return false;
  }
  if (hasBox && parseBoxInRange(value.box) === null) {
    return false;
  }
  return true;
}

export function isEditRegionRequest(
  message: unknown,
): message is EditRegionRequest {
  if (!isRecord(message)) {
    return false;
  }

  return (
    message.type === 'editRegion' &&
    typeof message.illustId === 'string' &&
    typeof message.regionId === 'string' &&
    isRegionChanges(message.changes)
  );
}

export function isDeleteCandidateRequest(
  message: unknown,
): message is DeleteCandidateRequest {
  if (!isRecord(message)) {
    return false;
  }

  return (
    message.type === 'deleteCandidate' &&
    typeof message.candidateId === 'string'
  );
}

export function isRestrictUserRequest(
  message: unknown,
): message is RestrictUserRequest {
  if (!isRecord(message)) {
    return false;
  }

  return (
    message.type === 'restrictUser' &&
    typeof message.userId === 'string' &&
    (message.kind === null || isRestrictionKind(message.kind))
  );
}

export function isSetDisplayNameRequest(
  message: unknown,
): message is SetDisplayNameRequest {
  if (!isRecord(message)) {
    return false;
  }

  return (
    message.type === 'setDisplayName' &&
    (message.displayName === null || typeof message.displayName === 'string')
  );
}

export function isGetProfileRequest(
  message: unknown,
): message is GetProfileRequest {
  if (!isRecord(message)) {
    return false;
  }

  return message.type === 'getProfile' && typeof message.userId === 'string';
}

function isProfileUpdate(value: unknown): value is ProfileUpdate {
  if (!isRecord(value)) {
    return false;
  }
  if (
    value.bio !== undefined &&
    value.bio !== null &&
    typeof value.bio !== 'string'
  ) {
    return false;
  }
  if (value.links !== undefined) {
    if (
      !Array.isArray(value.links) ||
      !value.links.every((entry) => typeof entry === 'string')
    ) {
      return false;
    }
  }
  if (
    value.visibility !== undefined &&
    !oneOf(PROFILE_VISIBILITIES, value.visibility)
  ) {
    return false;
  }
  if (
    value.hideActivity !== undefined &&
    typeof value.hideActivity !== 'boolean'
  ) {
    return false;
  }
  return true;
}

export function isUpdateProfileRequest(
  message: unknown,
): message is UpdateProfileRequest {
  if (!isRecord(message)) {
    return false;
  }
  return message.type === 'updateProfile' && isProfileUpdate(message.changes);
}

export function isListProfileWorksRequest(
  message: unknown,
): message is ListProfileWorksRequest {
  if (!isRecord(message)) {
    return false;
  }
  return (
    message.type === 'listProfileWorks' &&
    typeof message.userId === 'string' &&
    isOptionalCursor(message.cursor)
  );
}

export function isClearProfileRequest(
  message: unknown,
): message is ClearProfileRequest {
  if (!isRecord(message)) {
    return false;
  }
  return message.type === 'clearProfile' && typeof message.userId === 'string';
}

export function isSetFollowRequest(
  message: unknown,
): message is SetFollowRequest {
  if (!isRecord(message)) {
    return false;
  }
  return (
    message.type === 'setFollow' &&
    typeof message.userId === 'string' &&
    typeof message.follow === 'boolean'
  );
}

function isReportDraft(value: unknown): value is ReportDraft {
  return parseReportDraft(value) !== null;
}

function isOptionalCursor(value: unknown): boolean {
  return value === undefined || value === null || typeof value === 'string';
}

export function isCreateReportRequest(
  message: unknown,
): message is CreateReportRequest {
  if (!isRecord(message)) {
    return false;
  }
  return message.type === 'createReport' && isReportDraft(message.draft);
}

export function isListReportsRequest(
  message: unknown,
): message is ListReportsRequest {
  if (!isRecord(message)) {
    return false;
  }
  return message.type === 'listReports' && isOptionalCursor(message.cursor);
}

export function isResolveReportRequest(
  message: unknown,
): message is ResolveReportRequest {
  if (!isRecord(message)) {
    return false;
  }
  return (
    message.type === 'resolveReport' &&
    typeof message.reportId === 'string' &&
    oneOf(REPORT_ACTIONS, message.action)
  );
}

export function isListModerationLogRequest(
  message: unknown,
): message is ListModerationLogRequest {
  if (!isRecord(message)) {
    return false;
  }
  return (
    message.type === 'listModerationLog' && isOptionalCursor(message.cursor)
  );
}

export function isGetRequestsRequest(
  message: unknown,
): message is GetRequestsRequest {
  if (!isRecord(message)) {
    return false;
  }
  return message.type === 'getRequests' && typeof message.illustId === 'string';
}

export function isGetTranslatedIllustsRequest(
  message: unknown,
): message is GetTranslatedIllustsRequest {
  if (!isRecord(message) || message.type !== 'getTranslatedIllusts') {
    return false;
  }
  if (!Array.isArray(message.illustIds)) {
    return false;
  }
  if (
    message.illustIds.length === 0 ||
    message.illustIds.length > LISTING_BATCH_MAX
  ) {
    return false;
  }
  return message.illustIds.every((id) => typeof id === 'string');
}

export function isSetRequestRequest(
  message: unknown,
): message is SetRequestRequest {
  if (!isRecord(message)) {
    return false;
  }
  return (
    message.type === 'setRequest' &&
    typeof message.illustId === 'string' &&
    (message.language === null || isLanguageCode(message.language)) &&
    (message.post === undefined || parsePostMeta(message.post) !== null)
  );
}

function isOptionalLanguage(value: unknown): boolean {
  return value === undefined || value === null || isLanguageCode(value);
}

function isOptionalQuery(value: unknown): boolean {
  return value === undefined || typeof value === 'string';
}

function isOptionalBoolean(value: unknown): boolean {
  return value === undefined || typeof value === 'boolean';
}

export function isBrowseTranslatedRequest(
  message: unknown,
): message is BrowseTranslatedRequest {
  if (!isRecord(message)) {
    return false;
  }
  return (
    message.type === 'browseTranslated' &&
    isOptionalLanguage(message.language) &&
    isOptionalQuery(message.q) &&
    isOptionalCursor(message.cursor) &&
    isOptionalBoolean(message.following)
  );
}

export function isBrowseRequestedRequest(
  message: unknown,
): message is BrowseRequestedRequest {
  if (!isRecord(message)) {
    return false;
  }
  return (
    message.type === 'browseRequested' &&
    isLanguageCode(message.language) &&
    isOptionalCursor(message.cursor)
  );
}

export function isBrowseRecentRequest(
  message: unknown,
): message is BrowseRecentRequest {
  if (!isRecord(message)) {
    return false;
  }
  return (
    message.type === 'browseRecent' &&
    isOptionalLanguage(message.language) &&
    isOptionalCursor(message.cursor) &&
    isOptionalBoolean(message.following)
  );
}

export function isBrowseUntranslatedRequest(
  message: unknown,
): message is BrowseUntranslatedRequest {
  if (!isRecord(message)) {
    return false;
  }
  return (
    message.type === 'browseUntranslated' &&
    isOptionalLanguage(message.language) &&
    isOptionalCursor(message.cursor)
  );
}

export function isOpenProfileRequest(
  message: unknown,
): message is OpenProfileRequest {
  if (!isRecord(message)) {
    return false;
  }

  return (
    message.type === 'openProfile' &&
    typeof message.userId === 'string' &&
    message.userId.length > 0
  );
}
