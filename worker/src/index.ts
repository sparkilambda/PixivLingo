import { getSession, requestCode, signOut, verifyCode } from './auth';
import { corsPreflight, withCors } from './cors';
import type { Env } from './env';
import { error, isNumericId } from './http';
import { mailSenderFromEnv, type MailSender } from './mail';
import { getRegions, getTranslations, methodNotAllowed } from './regions';

const REGIONS_PATH = /^\/v1\/illusts\/([^/]+)\/regions$/;
const TRANSLATIONS_PATH =
  /^\/v1\/illusts\/([^/]+)\/regions\/([^/]+)\/translations$/;

export async function handleRequest(
  request: Request,
  env: Env,
  mail: MailSender | null = mailSenderFromEnv(env),
): Promise<Response> {
  return withCors(await routeRequest(request, env, mail));
}

async function routeRequest(
  request: Request,
  env: Env,
  mail: MailSender | null,
): Promise<Response> {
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
    if (request.method !== 'GET') {
      return methodNotAllowed();
    }
    const illustId = decodeURIComponent(regionsMatch[1] ?? '');
    if (!isNumericId(illustId)) {
      return error('invalid_illust_id', 400);
    }
    return getRegions(env, illustId);
  }

  const translationsMatch = TRANSLATIONS_PATH.exec(pathname);
  if (translationsMatch) {
    if (request.method !== 'GET') {
      return methodNotAllowed();
    }
    const illustId = decodeURIComponent(translationsMatch[1] ?? '');
    const regionId = decodeURIComponent(translationsMatch[2] ?? '');
    if (!isNumericId(illustId)) {
      return error('invalid_illust_id', 400);
    }
    return getTranslations(env, illustId, regionId);
  }

  if (pathname === '/v1/auth/code') {
    if (request.method !== 'POST') {
      return methodNotAllowed();
    }
    return requestCode(request, env, mail);
  }

  if (pathname === '/v1/auth/verify') {
    if (request.method !== 'POST') {
      return methodNotAllowed();
    }
    return verifyCode(request, env);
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
