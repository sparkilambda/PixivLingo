import type { AuthResult } from '../auth';
import type {
  CreateReportResponse,
  DisplayNameResponse,
  ModerationLogResponse,
  ModerationResponse,
  ProfileResponse,
  ProfileUpdateResponse,
  ProfileWorksResponse,
  ClearProfileResponse,
  FollowResponse,
  RateResponse,
  ReportPageResponse,
  BrowseRecentResponse,
  BrowseRequestedResponse,
  BrowseTranslatedResponse,
  BrowseUntranslatedResponse,
  RequestResponse,
  RequestsResponse,
  ResolveReportResponse,
  SubmitResponse,
  TranslatedIllustsResponse,
} from '../provider/types';
import type {
  BrowseRecentQuery,
  BrowseRequestedQuery,
  BrowseTranslatedQuery,
  BrowseUntranslatedQuery,
} from '../browse';
import type { LanguageCode } from '../languages';
import type { PostMeta } from '../posts';
import type { PublicSession, VoteValue } from '../storage';
import type {
  RegionChanges,
  ReportAction,
  ReportDraft,
  ProfileUpdate,
  RestrictionKind,
  TextRegion,
  TranslationCandidate,
  TranslationDraft,
} from '../types';

export type GetRegionsRequest = {
  type: 'getRegions';
  illustId: string;
  languages: string[];
};

export type GetTranslationsRequest = {
  type: 'getTranslations';
  illustId: string;
  regionId: string;
};

export type RateRequest = {
  type: 'rate';
  candidateId: string;
  value: VoteValue | null;
};

export type SubmitRequest = {
  type: 'submit';
  draft: TranslationDraft;
};

export type DeleteRegionRequest = {
  type: 'deleteRegion';
  illustId: string;
  regionId: string;
};

export type EditRegionRequest = {
  type: 'editRegion';
  illustId: string;
  regionId: string;
  changes: RegionChanges;
};

export type DeleteCandidateRequest = {
  type: 'deleteCandidate';
  candidateId: string;
};

export type RestrictUserRequest = {
  type: 'restrictUser';
  userId: string;
  kind: RestrictionKind | null;
};

export type GetProfileRequest = {
  type: 'getProfile';
  userId: string;
};

export type SetDisplayNameRequest = {
  type: 'setDisplayName';
  displayName: string | null;
};

export type UpdateProfileRequest = {
  type: 'updateProfile';
  changes: ProfileUpdate;
};

export type ListProfileWorksRequest = {
  type: 'listProfileWorks';
  userId: string;
  cursor?: string | null;
};

export type ClearProfileRequest = {
  type: 'clearProfile';
  userId: string;
};

export type SetFollowRequest = {
  type: 'setFollow';
  userId: string;
  follow: boolean;
};

export type CreateReportRequest = {
  type: 'createReport';
  draft: ReportDraft;
};

export type ListReportsRequest = {
  type: 'listReports';
  cursor?: string | null;
};

export type ResolveReportRequest = {
  type: 'resolveReport';
  reportId: string;
  action: ReportAction;
};

export type ListModerationLogRequest = {
  type: 'listModerationLog';
  cursor?: string | null;
};

export type GetRequestsRequest = {
  type: 'getRequests';
  illustId: string;
};

export type GetTranslatedIllustsRequest = {
  type: 'getTranslatedIllusts';
  illustIds: string[];
};

export type SetRequestRequest = {
  type: 'setRequest';
  illustId: string;
  language: LanguageCode | null;
  post?: PostMeta;
};

export type BrowseTranslatedRequest = {
  type: 'browseTranslated';
} & BrowseTranslatedQuery;

export type BrowseRequestedRequest = {
  type: 'browseRequested';
} & BrowseRequestedQuery;

export type BrowseRecentRequest = {
  type: 'browseRecent';
} & BrowseRecentQuery;

export type BrowseUntranslatedRequest = {
  type: 'browseUntranslated';
} & BrowseUntranslatedQuery;

export type OpenProfileRequest = {
  type: 'openProfile';
  userId: string;
};

export type AuthSignInRequest = {
  type: 'authSignIn';
  username: string;
  password: string;
};

export type AuthSignUpRequest = {
  type: 'authSignUp';
  username: string;
  email: string;
  password: string;
};

export type AuthSignOutRequest = {
  type: 'authSignOut';
};

export type AuthGetSessionRequest = {
  type: 'authGetSession';
};

export type ProviderRequest =
  | GetRegionsRequest
  | GetTranslationsRequest
  | RateRequest
  | SubmitRequest
  | DeleteRegionRequest
  | EditRegionRequest
  | DeleteCandidateRequest
  | RestrictUserRequest
  | GetProfileRequest
  | SetDisplayNameRequest
  | UpdateProfileRequest
  | ListProfileWorksRequest
  | ClearProfileRequest
  | SetFollowRequest
  | CreateReportRequest
  | ListReportsRequest
  | ResolveReportRequest
  | ListModerationLogRequest
  | GetRequestsRequest
  | GetTranslatedIllustsRequest
  | SetRequestRequest
  | BrowseTranslatedRequest
  | BrowseRequestedRequest
  | BrowseRecentRequest
  | BrowseUntranslatedRequest;

export type AuthRequest =
  | AuthSignInRequest
  | AuthSignUpRequest
  | AuthSignOutRequest
  | AuthGetSessionRequest;

export type ReadErrorCode = 'unavailable';

export type RegionsResponse =
  { ok: true; value: TextRegion[] } | { ok: false; error: ReadErrorCode };

export type TranslationsResponse =
  | { ok: true; value: TranslationCandidate[] }
  | { ok: false; error: ReadErrorCode };

export type ProviderResponse =
  | RegionsResponse
  | TranslationsResponse
  | SubmitResponse
  | RateResponse
  | ModerationResponse
  | ProfileResponse
  | ProfileUpdateResponse
  | ProfileWorksResponse
  | ClearProfileResponse
  | FollowResponse
  | DisplayNameResponse
  | CreateReportResponse
  | ReportPageResponse
  | ResolveReportResponse
  | ModerationLogResponse
  | RequestsResponse
  | TranslatedIllustsResponse
  | RequestResponse
  | BrowseTranslatedResponse
  | BrowseRequestedResponse
  | BrowseRecentResponse
  | BrowseUntranslatedResponse
  | undefined;

export type AuthResponse =
  | AuthResult<undefined>
  | AuthResult<PublicSession>
  | PublicSession
  | null
  | undefined;

export type {
  CreateReportResponse,
  DisplayNameResponse,
  ModerationLogResponse,
  ModerationResponse,
  ProfileResponse,
  ProfileUpdateResponse,
  ProfileWorksResponse,
  ClearProfileResponse,
  FollowResponse,
  RateResponse,
  ReportPageResponse,
  BrowseRecentResponse,
  BrowseRequestedResponse,
  BrowseTranslatedResponse,
  BrowseUntranslatedResponse,
  RequestResponse,
  RequestsResponse,
  ResolveReportResponse,
  SubmitResponse,
  TranslatedIllustsResponse,
};
