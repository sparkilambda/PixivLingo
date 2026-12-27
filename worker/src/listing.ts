import {
  LISTING_BATCH_MAX,
  type TranslatedIllust,
} from '../../src/lib/listing';
import { languagesByIllust } from './browse';
import type { Env } from './env';
import { error, isNumericId } from './http';

function parseIllustIds(value: string | null): string[] | null {
  if (value === null || value.trim() === '') {
    return null;
  }
  const ids: string[] = [];
  const seen = new Set<string>();
  for (const entry of value.split(',')) {
    const id = entry.trim();
    if (!isNumericId(id)) {
      return null;
    }
    if (seen.has(id)) {
      continue;
    }
    seen.add(id);
    ids.push(id);
  }
  if (ids.length === 0 || ids.length > LISTING_BATCH_MAX) {
    return null;
  }
  return ids;
}

export async function listTranslatedIllusts(
  request: Request,
  env: Env,
): Promise<Response> {
  const url = new URL(request.url);
  const ids = parseIllustIds(url.searchParams.get('ids'));
  if (!ids) {
    return error('invalid', 400);
  }

  const languages = await languagesByIllust(env, ids);
  const illusts: TranslatedIllust[] = [];
  for (const illustId of ids) {
    const list = languages.get(illustId);
    if (!list || list.length === 0) {
      continue;
    }
    illusts.push({ illustId, languages: list });
  }

  return Response.json(
    { illusts },
    { headers: { 'Cache-Control': 'public, max-age=60' } },
  );
}
