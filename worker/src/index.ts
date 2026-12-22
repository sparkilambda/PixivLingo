import { getSession, signIn, signOut, signUp } from './auth';
import { corsPreflight, withCors } from './cors';
import type { Env } from './env';
import { error, isNumericId } from './http';
import { getRegions, getTranslations, methodNotAllowed } from './regions';
import {
  deleteCandidate,
  deleteRegion,
  liftRestriction,
  putRestriction,
} from './moderation';
import { createRegion, createTranslation } from './submissions';
import { clearVote, putVote } from './votes';

const REGIONS_PATH = /^\/v1\/illusts\/([^/]+)\/regions$/;
const TRANSLATIONS_PATH =
  /^\/v1\/illusts\/([^/]+)\/regions\/([^/]+)\/translations$/;
const VOTE_PATH = /^\/v1\/candidates\/([^/]+)\/vote$/;
const CANDIDATE_PATH = /^\/v1\/candidates\/([^/]+)$/;
const REGION_PATH = /^\/v1\/regions\/([^/]+)$/;
const RESTRICTION_PATH = /^\/v1\/users\/([^/]+)\/restriction$/;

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

  if (pathname === '/health') {
    if (request.method !== 'GET') {
      return methodNotAllowed();
    }
    return Response.json({ ok: true });
  }

  const regionsMatch = REGIONS_PATH.exec(pathname);
  if (regionsMatch) {
    const illustId = decodeURIComponent(regionsMatch[1] ?? '');
    if (!isNumericId(illustId)) {
      return error('invalid_illust_id', 400);
    }
    if (request.method === 'GET') {
      return getRegions(env, illustId);
    }
    if (request.method === 'POST') {
      return createRegion(request, env, illustId);
    }
    return methodNotAllowed();
  }

  const translationsMatch = TRANSLATIONS_PATH.exec(pathname);
  if (translationsMatch) {
    const illustId = decodeURIComponent(translationsMatch[1] ?? '');
    const regionId = decodeURIComponent(translationsMatch[2] ?? '');
    if (!isNumericId(illustId)) {
      return error('invalid_illust_id', 400);
    }
    if (request.method === 'GET') {
      return getTranslations(request, env, illustId, regionId);
    }
    if (request.method === 'POST') {
      return createTranslation(request, env, illustId, regionId);
    }
    return methodNotAllowed();
  }

  const candidateMatch = CANDIDATE_PATH.exec(pathname);
  if (candidateMatch) {
    const candidateId = decodeURIComponent(candidateMatch[1] ?? '');
    if (!candidateId) {
      return error('not_found', 404);
    }
    if (request.method === 'DELETE') {
      return deleteCandidate(request, env, candidateId);
    }
    return methodNotAllowed();
  }

  const regionMatch = REGION_PATH.exec(pathname);
  if (regionMatch) {
    const regionId = decodeURIComponent(regionMatch[1] ?? '');
    if (!regionId) {
      return error('not_found', 404);
    }
    if (request.method === 'DELETE') {
      return deleteRegion(request, env, regionId);
    }
    return methodNotAllowed();
  }

  const restrictionMatch = RESTRICTION_PATH.exec(pathname);
  if (restrictionMatch) {
    const userId = decodeURIComponent(restrictionMatch[1] ?? '');
    if (!userId) {
      return error('not_found', 404);
    }
    if (request.method === 'PUT') {
      return putRestriction(request, env, userId);
    }
    if (request.method === 'DELETE') {
      return liftRestriction(request, env, userId);
    }
    return methodNotAllowed();
  }

  const voteMatch = VOTE_PATH.exec(pathname);
  if (voteMatch) {
    const candidateId = decodeURIComponent(voteMatch[1] ?? '');
    if (!candidateId) {
      return error('not_found', 404);
    }
    if (request.method === 'PUT') {
      return putVote(request, env, candidateId);
    }
    if (request.method === 'DELETE') {
      return clearVote(request, env, candidateId);
    }
    return methodNotAllowed();
  }

  if (pathname === '/v1/auth/sign-up') {
    if (request.method !== 'POST') {
      return methodNotAllowed();
    }
    return signUp(request, env);
  }

  if (pathname === '/v1/auth/sign-in') {
    if (request.method !== 'POST') {
      return methodNotAllowed();
    }
    return signIn(request, env);
  }

  if (pathname === '/v1/auth/session') {
    if (request.method !== 'GET') {
      return methodNotAllowed();
    }
    return getSession(request, env);
  }

  if (pathname === '/v1/auth/sign-out') {
    if (request.method !== 'POST') {
      return methodNotAllowed();
    }
    return signOut(request, env);
  }

  return error('not_found', 404);
}

export default {
  fetch(request: Request, env: Env): Promise<Response> {
    return handleRequest(request, env);
  },
};
