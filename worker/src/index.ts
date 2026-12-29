import { findUser, getSession, signIn, signOut, signUp } from './auth';
import { cleanupExpired } from './cleanup';
import type { ResolvedSession } from './auth';
import { corsPreflight, withCors } from './cors';
import type { Env } from './env';
import { error, isNumericId, methodNotAllowed } from './http';
import { putDisplayName } from './display-name';
import { deleteFollow, putFollow } from './follows';
import {
  clearProfileAbout,
  getProfile,
  listProfileWorks,
  patchProfile,
} from './profile';
import { getRegions, getTranslations, parsePreviewLanguages } from './regions';
import {
  deleteCandidate,
  deleteRegion,
  editRegion,
  liftRestriction,
  putRestriction,
} from './moderation';
import { listModerationLog } from './moderation-log';
import { createReport, listReports, resolveReport } from './reports';
import {
  listRecent,
  listRequested,
  listTranslated,
  listUntranslated,
} from './browse';
import { listTranslatedIllusts } from './listing';
import { clearRequest, getRequests, putRequest } from './requests';
import { createRegion, createTranslation } from './submissions';
import { clearVote, putVote } from './votes';

type AuthMode = 'none' | 'user' | 'moderator';

type RouteContext = {
  request: Request;
  env: Env;
  params: string[];
  user: ResolvedSession | null;
};

type Route = {
  method: string;
  pattern: RegExp;
  auth: AuthMode;
  readsUser?: boolean;
  handle: (context: RouteContext) => Promise<Response> | Response;
};

function requireParam(value: string | undefined): string | Response {
  if (!value) {
    return error('not_found', 404);
  }
  return value;
}

function requireIllustId(value: string | undefined): string | Response {
  const illustId = value ?? '';
  if (!isNumericId(illustId)) {
    return error('invalid_illust_id', 400);
  }
  return illustId;
}

function signedIn(user: ResolvedSession | null): ResolvedSession {
  if (!user) {
    throw new Error('route required a signed-in user');
  }
  return user;
}

const ROUTES: Route[] = [
  {
    method: 'GET',
    pattern: /^\/health$/,
    auth: 'none',
    handle: () => Response.json({ ok: true }),
  },
  {
    method: 'GET',
    pattern: /^\/v1\/browse\/translated$/,
    auth: 'none',
    readsUser: true,
    handle: ({ request, env, user }) => listTranslated(request, env, user),
  },
  {
    method: 'GET',
    pattern: /^\/v1\/browse\/requested$/,
    auth: 'none',
    handle: ({ request, env }) => listRequested(request, env),
  },
  {
    method: 'GET',
    pattern: /^\/v1\/browse\/recent$/,
    auth: 'none',
    readsUser: true,
    handle: ({ request, env, user }) => listRecent(request, env, user),
  },
  {
    method: 'GET',
    pattern: /^\/v1\/browse\/untranslated$/,
    auth: 'none',
    handle: ({ request, env }) => listUntranslated(request, env),
  },
  {
    method: 'GET',
    pattern: /^\/v1\/illusts\/translated$/,
    auth: 'none',
    handle: ({ request, env }) => listTranslatedIllusts(request, env),
  },
  {
    method: 'GET',
    pattern: /^\/v1\/illusts\/([^/]+)\/regions$/,
    auth: 'none',
    handle: ({ request, env, params }) => {
      const illustId = requireIllustId(params[0]);
      if (illustId instanceof Response) {
        return illustId;
      }
      return getRegions(env, illustId, parsePreviewLanguages(request));
    },
  },
  {
    method: 'GET',
    pattern: /^\/v1\/illusts\/([^/]+)\/request$/,
    auth: 'none',
    readsUser: true,
    handle: ({ env, params, user }) => {
      const illustId = requireIllustId(params[0]);
      if (illustId instanceof Response) {
        return illustId;
      }
      return getRequests(env, illustId, user);
    },
  },
  {
    method: 'PUT',
    pattern: /^\/v1\/illusts\/([^/]+)\/request$/,
    auth: 'user',
    handle: ({ request, env, params, user }) => {
      const illustId = requireIllustId(params[0]);
      if (illustId instanceof Response) {
        return illustId;
      }
      return putRequest(request, env, illustId, signedIn(user));
    },
  },
  {
    method: 'DELETE',
    pattern: /^\/v1\/illusts\/([^/]+)\/request$/,
    auth: 'user',
    handle: ({ env, params, user }) => {
      const illustId = requireIllustId(params[0]);
      if (illustId instanceof Response) {
        return illustId;
      }
      return clearRequest(env, illustId, signedIn(user));
    },
  },
  {
    method: 'POST',
    pattern: /^\/v1\/illusts\/([^/]+)\/regions$/,
    auth: 'user',
    handle: ({ request, env, params, user }) => {
      const illustId = requireIllustId(params[0]);
      if (illustId instanceof Response) {
        return illustId;
      }
      return createRegion(request, env, illustId, signedIn(user));
    },
  },
  {
    method: 'GET',
    pattern: /^\/v1\/illusts\/([^/]+)\/regions\/([^/]+)\/translations$/,
    auth: 'none',
    readsUser: true,
    handle: ({ env, params, user }) => {
      const illustId = requireIllustId(params[0]);
      if (illustId instanceof Response) {
        return illustId;
      }
      return getTranslations(env, illustId, params[1] ?? '', user);
    },
  },
  {
    method: 'POST',
    pattern: /^\/v1\/illusts\/([^/]+)\/regions\/([^/]+)\/translations$/,
    auth: 'user',
    handle: ({ request, env, params, user }) => {
      const illustId = requireIllustId(params[0]);
      if (illustId instanceof Response) {
        return illustId;
      }
      return createTranslation(
        request,
        env,
        illustId,
        params[1] ?? '',
        signedIn(user),
      );
    },
  },
  {
    method: 'DELETE',
    pattern: /^\/v1\/candidates\/([^/]+)$/,
    auth: 'user',
    handle: ({ env, params, user }) => {
      const candidateId = requireParam(params[0]);
      if (candidateId instanceof Response) {
        return candidateId;
      }
      return deleteCandidate(env, candidateId, signedIn(user));
    },
  },
  {
    method: 'DELETE',
    pattern: /^\/v1\/regions\/([^/]+)$/,
    auth: 'user',
    handle: ({ env, params, user }) => {
      const regionId = requireParam(params[0]);
      if (regionId instanceof Response) {
        return regionId;
      }
      return deleteRegion(env, regionId, signedIn(user));
    },
  },
  {
    method: 'PATCH',
    pattern: /^\/v1\/regions\/([^/]+)$/,
    auth: 'user',
    handle: ({ request, env, params, user }) => {
      const regionId = requireParam(params[0]);
      if (regionId instanceof Response) {
        return regionId;
      }
      return editRegion(request, env, regionId, signedIn(user));
    },
  },
  {
    method: 'PUT',
    pattern: /^\/v1\/users\/([^/]+)\/display-name$/,
    auth: 'user',
    handle: ({ request, env, params, user }) => {
      const userId = requireParam(params[0]);
      if (userId instanceof Response) {
        return userId;
      }
      return putDisplayName(request, env, userId, signedIn(user));
    },
  },
  {
    method: 'GET',
    pattern: /^\/v1\/users\/([^/]+)\/profile$/,
    auth: 'none',
    readsUser: true,
    handle: ({ env, params, user }) => {
      const userId = requireParam(params[0]);
      if (userId instanceof Response) {
        return userId;
      }
      return getProfile(env, userId, user);
    },
  },
  {
    method: 'PATCH',
    pattern: /^\/v1\/users\/([^/]+)\/profile$/,
    auth: 'user',
    handle: ({ request, env, params, user }) => {
      const userId = requireParam(params[0]);
      if (userId instanceof Response) {
        return userId;
      }
      return patchProfile(request, env, userId, signedIn(user));
    },
  },
  {
    method: 'GET',
    pattern: /^\/v1\/users\/([^/]+)\/works$/,
    auth: 'none',
    readsUser: true,
    handle: ({ request, env, params, user }) => {
      const userId = requireParam(params[0]);
      if (userId instanceof Response) {
        return userId;
      }
      return listProfileWorks(request, env, userId, user);
    },
  },
  {
    method: 'DELETE',
    pattern: /^\/v1\/users\/([^/]+)\/about$/,
    auth: 'moderator',
    handle: ({ env, params, user }) => {
      const userId = requireParam(params[0]);
      if (userId instanceof Response) {
        return userId;
      }
      return clearProfileAbout(env, userId, signedIn(user));
    },
  },
  {
    method: 'PUT',
    pattern: /^\/v1\/users\/([^/]+)\/follow$/,
    auth: 'user',
    handle: ({ env, params, user }) => {
      const userId = requireParam(params[0]);
      if (userId instanceof Response) {
        return userId;
      }
      return putFollow(env, userId, signedIn(user));
    },
  },
  {
    method: 'DELETE',
    pattern: /^\/v1\/users\/([^/]+)\/follow$/,
    auth: 'user',
    handle: ({ env, params, user }) => {
      const userId = requireParam(params[0]);
      if (userId instanceof Response) {
        return userId;
      }
      return deleteFollow(env, userId, signedIn(user));
    },
  },
  {
    method: 'POST',
    pattern: /^\/v1\/reports$/,
    auth: 'user',
    handle: ({ request, env, user }) =>
      createReport(request, env, signedIn(user)),
  },
  {
    method: 'GET',
    pattern: /^\/v1\/reports$/,
    auth: 'moderator',
    handle: ({ request, env }) => listReports(request, env),
  },
  {
    method: 'POST',
    pattern: /^\/v1\/reports\/([^/]+)\/resolution$/,
    auth: 'moderator',
    handle: ({ request, env, params, user }) => {
      const reportId = requireParam(params[0]);
      if (reportId instanceof Response) {
        return reportId;
      }
      return resolveReport(request, env, reportId, signedIn(user));
    },
  },
  {
    method: 'GET',
    pattern: /^\/v1\/moderation\/actions$/,
    auth: 'moderator',
    handle: ({ request, env }) => listModerationLog(request, env),
  },
  {
    method: 'PUT',
    pattern: /^\/v1\/users\/([^/]+)\/restriction$/,
    auth: 'moderator',
    handle: ({ request, env, params, user }) => {
      const userId = requireParam(params[0]);
      if (userId instanceof Response) {
        return userId;
      }
      return putRestriction(request, env, userId, signedIn(user));
    },
  },
  {
    method: 'DELETE',
    pattern: /^\/v1\/users\/([^/]+)\/restriction$/,
    auth: 'moderator',
    handle: ({ env, params, user }) => {
      const userId = requireParam(params[0]);
      if (userId instanceof Response) {
        return userId;
      }
      return liftRestriction(env, userId, signedIn(user));
    },
  },
  {
    method: 'PUT',
    pattern: /^\/v1\/candidates\/([^/]+)\/vote$/,
    auth: 'user',
    handle: ({ request, env, params, user }) => {
      const candidateId = requireParam(params[0]);
      if (candidateId instanceof Response) {
        return candidateId;
      }
      return putVote(request, env, candidateId, signedIn(user));
    },
  },
  {
    method: 'DELETE',
    pattern: /^\/v1\/candidates\/([^/]+)\/vote$/,
    auth: 'user',
    handle: ({ env, params, user }) => {
      const candidateId = requireParam(params[0]);
      if (candidateId instanceof Response) {
        return candidateId;
      }
      return clearVote(env, candidateId, signedIn(user));
    },
  },
  {
    method: 'POST',
    pattern: /^\/v1\/auth\/sign-up$/,
    auth: 'none',
    handle: ({ request, env }) => signUp(request, env),
  },
  {
    method: 'POST',
    pattern: /^\/v1\/auth\/sign-in$/,
    auth: 'none',
    handle: ({ request, env }) => signIn(request, env),
  },
  {
    method: 'GET',
    pattern: /^\/v1\/auth\/session$/,
    auth: 'user',
    handle: ({ user }) => getSession(signedIn(user)),
  },
  {
    method: 'POST',
    pattern: /^\/v1\/auth\/sign-out$/,
    auth: 'none',
    handle: ({ request, env }) => signOut(request, env),
  },
];

export async function handleRequest(
  request: Request,
  env: Env,
): Promise<Response> {
  try {
    return withCors(await routeRequest(request, env));
  } catch (caught) {
    if (caught instanceof URIError) {
      return withCors(error('bad_request', 400));
    }
    return withCors(error('internal', 500));
  }
}

async function routeRequest(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url);
  const { pathname } = url;

  if (request.method === 'OPTIONS') {
    return corsPreflight();
  }

  const pathMatches = ROUTES.flatMap((route) => {
    const match = route.pattern.exec(pathname);
    return match ? [{ route, match }] : [];
  });
  if (pathMatches.length === 0) {
    return error('not_found', 404);
  }

  const matched = pathMatches.find(
    (entry) => entry.route.method === request.method,
  );
  if (!matched) {
    return methodNotAllowed();
  }

  const params = matched.match
    .slice(1)
    .map((value) => decodeURIComponent(value ?? ''));

  let user: ResolvedSession | null = null;
  if (matched.route.auth !== 'none' || matched.route.readsUser) {
    user = await findUser(request, env);
  }
  if (matched.route.auth === 'user' || matched.route.auth === 'moderator') {
    if (!user) {
      return error('unauthorized', 401);
    }
  }
  if (matched.route.auth === 'moderator' && user?.role !== 'moderator') {
    return error('forbidden', 403);
  }

  return matched.route.handle({ request, env, params, user });
}

export default {
  fetch(request: Request, env: Env): Promise<Response> {
    return handleRequest(request, env);
  },
  async scheduled(_controller: ScheduledController, env: Env): Promise<void> {
    await cleanupExpired(env);
  },
};
