import type { Env } from './env';
import { error, json } from './http';

type RegionRow = {
  id: string;
  illust_id: string;
  page_index: number;
  x: number;
  y: number;
  width: number;
  height: number;
  original: string;
};

type CandidateRow = {
  id: string;
  region_id: string;
  language: string;
  text: string;
  score: number;
  author_id: string;
};

function toRegion(row: RegionRow) {
  return {
    id: row.id,
    illustId: row.illust_id,
    pageIndex: row.page_index,
    box: {
      x: row.x,
      y: row.y,
      width: row.width,
      height: row.height,
    },
    original: row.original,
  };
}

function toCandidate(row: CandidateRow) {
  return {
    id: row.id,
    regionId: row.region_id,
    language: row.language,
    text: row.text,
    score: row.score,
    authorId: row.author_id,
  };
}

export async function getRegions(
  env: Env,
  illustId: string,
): Promise<Response> {
  const result = await env.DB.prepare(
    `SELECT id, illust_id, page_index, x, y, width, height, original
     FROM regions
     WHERE illust_id = ?
     ORDER BY page_index ASC, id ASC`,
  )
    .bind(illustId)
    .all<RegionRow>();

  return json(result.results.map(toRegion));
}

export async function getTranslations(
  env: Env,
  illustId: string,
  regionId: string,
): Promise<Response> {
  const region = await env.DB.prepare(
    `SELECT id FROM regions WHERE id = ? AND illust_id = ?`,
  )
    .bind(regionId, illustId)
    .first<{ id: string }>();

  if (!region) {
    return json([]);
  }

  const result = await env.DB.prepare(
    `SELECT id, region_id, language, text, score, author_id
     FROM candidates
     WHERE region_id = ?
     ORDER BY score DESC, id ASC`,
  )
    .bind(regionId)
    .all<CandidateRow>();

  return json(result.results.map(toCandidate));
}

export function methodNotAllowed(): Response {
  return error('method_not_allowed', 405);
}
