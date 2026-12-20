import type { Env } from './env';
import { error, isNumericId } from './http';
import { getRegions, getTranslations, methodNotAllowed } from './regions';

const REGIONS_PATH = /^\/v1\/illusts\/([^/]+)\/regions$/;
const TRANSLATIONS_PATH =
  /^\/v1\/illusts\/([^/]+)\/regions\/([^/]+)\/translations$/;

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const { pathname } = url;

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

    return error('not_found', 404);
  },
};
