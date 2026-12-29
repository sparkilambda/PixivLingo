import type { AuthClient, AuthResult } from '../auth';
import { isRecord } from '../guards';
import { isLanguageCode, type LanguageCode } from '../languages';
import { LISTING_BATCH_MAX } from '../listing';
import type { TranslationProvider } from '../provider/types';
import type { PublicSession, Session } from '../storage';
import {
  isAuthGetSessionRequest,
  isAuthSignInRequest,
  isAuthSignOutRequest,
  isAuthSignUpRequest,
  isCreateReportRequest,
  isDeleteCandidateRequest,
  isDeleteRegionRequest,
  isEditRegionRequest,
  isClearProfileRequest,
  isSetFollowRequest,
  isGetProfileRequest,
  isGetRegionsRequest,
  isListProfileWorksRequest,
  isGetRequestsRequest,
  isGetTranslatedIllustsRequest,
  isGetTranslationsRequest,
  isListModerationLogRequest,
  isListReportsRequest,
  isRateRequest,
  isResolveReportRequest,
  isRestrictUserRequest,
  isSetDisplayNameRequest,
  isSetRequestRequest,
  isUpdateProfileRequest,
  isSubmitRequest,
  isBrowseRecentRequest,
  isBrowseRequestedRequest,
  isBrowseTranslatedRequest,
  isBrowseUntranslatedRequest,
} from './guards';
import type { AuthResponse, ProviderResponse } from './protocol';

const EXTENSION_PAGE_MESSAGE_TYPES = new Set([
  'authSignIn',
  'authSignUp',
  'authSignOut',
  'authGetSession',
  'getProfile',
  'restrictUser',
  'setDisplayName',
  'updateProfile',
  'listProfileWorks',
  'clearProfile',
  'setFollow',
  'listReports',
  'resolveReport',
  'listModerationLog',
  'browseTranslated',
  'browseRequested',
  'browseRecent',
  'browseUntranslated',
]);

export function isExtensionPageOnlyMessage(message: unknown): boolean {
  return (
    isRecord(message) &&
    typeof message.type === 'string' &&
    EXTENSION_PAGE_MESSAGE_TYPES.has(message.type)
  );
}

export function isExtensionPageSender(
  sender: { tab?: unknown; url?: string },
  extensionRoot: string,
): boolean {
  return typeof sender.url === 'string' && sender.url.startsWith(extensionRoot);
}

function withoutToken(session: Session): PublicSession {
  return {
    userId: session.userId,
    username: session.username,
    email: session.email,
    expiresAt: session.expiresAt,
    role: session.role,
  };
}

function publicAuthResult(
  result: AuthResult<Session>,
): AuthResult<PublicSession> {
  if (!result.ok) {
    return result;
  }
  return { ok: true, value: withoutToken(result.value) };
}

/** Handle a popup auth message. Unknown messages are ignored. */
export async function handleAuthMessage(
  auth: AuthClient,
  message: unknown,
): Promise<AuthResponse> {
  if (isAuthSignInRequest(message)) {
    return publicAuthResult(
      await auth.signIn(message.username, message.password),
    );
  }

  if (isAuthSignUpRequest(message)) {
    return publicAuthResult(
      await auth.signUp(message.username, message.email, message.password),
    );
  }

  if (isAuthSignOutRequest(message)) {
    await auth.signOut();
    return undefined;
  }

  if (isAuthGetSessionRequest(message)) {
    const session = await auth.getSession();
    return session ? withoutToken(session) : null;
  }

  return undefined;
}

/** Handle a content-script message. Unknown messages are ignored. */
export async function handleMessage(
  provider: TranslationProvider,
  message: unknown,
): Promise<ProviderResponse> {
  if (isGetRegionsRequest(message)) {
    const languages: LanguageCode[] = [];
    const seen = new Set<LanguageCode>();
    for (const entry of message.languages) {
      if (!isLanguageCode(entry) || seen.has(entry)) {
        continue;
      }
      seen.add(entry);
      languages.push(entry);
    }
    return provider.getRegions(message.illustId, languages);
  }

  if (isGetTranslationsRequest(message)) {
    return provider.getTranslations(message.illustId, message.regionId);
  }

  if (isRateRequest(message)) {
    return provider.rate(message.candidateId, message.value);
  }

  if (isSubmitRequest(message)) {
    return provider.submit(message.draft);
  }

  if (isDeleteRegionRequest(message)) {
    return provider.deleteRegion(message.illustId, message.regionId);
  }

  if (isEditRegionRequest(message)) {
    return provider.editRegion(
      message.illustId,
      message.regionId,
      message.changes,
    );
  }

  if (isDeleteCandidateRequest(message)) {
    return provider.deleteCandidate(message.candidateId);
  }

  if (isRestrictUserRequest(message)) {
    return provider.restrictUser(message.userId, message.kind);
  }

  if (isGetProfileRequest(message)) {
    return provider.getProfile(message.userId);
  }

  if (isSetDisplayNameRequest(message)) {
    return provider.setDisplayName(message.displayName);
  }

  if (isUpdateProfileRequest(message)) {
    return provider.updateProfile(message.changes);
  }

  if (isListProfileWorksRequest(message)) {
    return provider.listProfileWorks(message.userId, message.cursor);
  }

  if (isClearProfileRequest(message)) {
    return provider.clearProfile(message.userId);
  }

  if (isSetFollowRequest(message)) {
    return provider.setFollow(message.userId, message.follow);
  }

  if (isCreateReportRequest(message)) {
    return provider.createReport(message.draft);
  }

  if (isListReportsRequest(message)) {
    return provider.listReports(message.cursor);
  }

  if (isResolveReportRequest(message)) {
    return provider.resolveReport(message.reportId, message.action);
  }

  if (isListModerationLogRequest(message)) {
    return provider.listModerationLog(message.cursor);
  }

  if (isGetRequestsRequest(message)) {
    return provider.getRequests(message.illustId);
  }

  if (isGetTranslatedIllustsRequest(message)) {
    const illustIds: string[] = [];
    const seen = new Set<string>();
    for (const entry of message.illustIds) {
      if (!/^[0-9]+$/.test(entry) || seen.has(entry)) {
        continue;
      }
      seen.add(entry);
      illustIds.push(entry);
      if (illustIds.length === LISTING_BATCH_MAX) {
        break;
      }
    }
    if (illustIds.length === 0) {
      return { ok: true, value: [] };
    }
    return provider.getTranslatedIllusts(illustIds);
  }

  if (isSetRequestRequest(message)) {
    return provider.setRequest(
      message.illustId,
      message.language,
      message.post,
    );
  }

  if (isBrowseTranslatedRequest(message)) {
    return provider.browseTranslated({
      language: message.language,
      q: message.q,
      cursor: message.cursor,
      following: message.following,
    });
  }

  if (isBrowseRequestedRequest(message)) {
    return provider.browseRequested({
      language: message.language,
      cursor: message.cursor,
    });
  }

  if (isBrowseRecentRequest(message)) {
    return provider.browseRecent({
      language: message.language,
      cursor: message.cursor,
      following: message.following,
    });
  }

  if (isBrowseUntranslatedRequest(message)) {
    return provider.browseUntranslated({
      language: message.language,
      cursor: message.cursor,
    });
  }

  return undefined;
}
