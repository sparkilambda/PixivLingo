import {
  LANGUAGE_CODES,
  isLanguageCode,
  type LanguageCode,
} from '../../src/lib/languages';
import type {
  TextRegion,
  TranslationCandidate,
  TranslationPreview,
} from '../../src/lib/types';
import type { SessionUser } from './auth';
import type { Env } from './env';
import { error, json } from './http';
import { rankCandidates, wilsonLowerBound } from '../../src/lib/ranking';
import { ACCOUNT_AGE_MS } from './votes';

type RegionRow = {
  id: string;
  illust_id: string;
  page_index: number;
  x: number;
  y: number;
  width: number;
  height: number;
  original: string;
  author_id: string | null;
};

type CandidateVoteRow = {
  id: string;
  region_id: string;
  language: string;
  text: string;
  author_id: string;
  author_name: string;
  upvotes: number | null;
  downvotes: number | null;
  my_vote: number | null;
};

const REGIONS_SQL = `SELECT id, illust_id, page_index, x, y, width, height, original, author_id
     FROM regions
     WHERE illust_id = ? AND deleted_at IS NULL
     ORDER BY page_index ASC, id ASC`;

const CANDIDATE_AGGREGATE_SQL = `SELECT
       c.id,
       c.region_id,
       c.language,
       c.text,
       c.author_id,
       COALESCE(au.display_name, au.username, c.author_id) AS author_name,
       SUM(
         CASE
           WHEN v.value = 1
             AND v.user_id != c.author_id
             AND u.created_at <= ?
           THEN 1
           ELSE 0
         END
       ) AS upvotes,
       SUM(
         CASE
           WHEN v.value = -1
             AND v.user_id != c.author_id
             AND u.created_at <= ?
           THEN 1
           ELSE 0
         END
       ) AS downvotes,
       MAX(CASE WHEN v.user_id = ? THEN v.value END) AS my_vote
     FROM candidates c
     LEFT JOIN users au ON au.id = c.author_id
     LEFT JOIN votes v ON v.candidate_id = c.id
     LEFT JOIN users u ON u.id = v.user_id`;

function toRegion(row: RegionRow): TextRegion {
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
    authorId: row.author_id,
  } satisfies TextRegion;
}

function eligibleCutoff(now = Date.now()): string {
  return new Date(now - ACCOUNT_AGE_MS).toISOString();
}

function toCandidate(
  row: CandidateVoteRow,
  signedIn: boolean,
): TranslationCandidate {
  const upvotes = row.upvotes ?? 0;
  const downvotes = row.downvotes ?? 0;

  return {
    id: row.id,
    regionId: row.region_id,
    language: row.language,
    text: row.text,
    upvotes,
    downvotes,
    score: wilsonLowerBound(upvotes, downvotes),
    authorId: row.author_id,
    authorName: row.author_name,
    ...(signedIn
      ? {
          myVote: row.my_vote === 1 || row.my_vote === -1 ? row.my_vote : null,
        }
      : {}),
  } satisfies TranslationCandidate;
}

function candidateQuery(
  env: Env,
  scopeSql: string,
  cutoff: string,
  userId: string,
  scopeId: string,
): D1PreparedStatement {
  return env.DB.prepare(
    `${CANDIDATE_AGGREGATE_SQL}
     WHERE ${scopeSql} AND c.deleted_at IS NULL
     GROUP BY c.id`,
  ).bind(cutoff, cutoff, userId, scopeId);
}

function isRegionRow(value: unknown): value is RegionRow {
  return (
    typeof value === 'object' &&
    value !== null &&
    'id' in value &&
    typeof value.id === 'string' &&
    'illust_id' in value &&
    typeof value.illust_id === 'string' &&
    'page_index' in value &&
    typeof value.page_index === 'number' &&
    'x' in value &&
    typeof value.x === 'number' &&
    'y' in value &&
    typeof value.y === 'number' &&
    'width' in value &&
    typeof value.width === 'number' &&
    'height' in value &&
    typeof value.height === 'number' &&
    'original' in value &&
    typeof value.original === 'string' &&
    'author_id' in value &&
    (value.author_id === null || typeof value.author_id === 'string')
  );
}

function isCandidateVoteRow(value: unknown): value is CandidateVoteRow {
  return (
    typeof value === 'object' &&
    value !== null &&
    'id' in value &&
    typeof value.id === 'string' &&
    'region_id' in value &&
    typeof value.region_id === 'string' &&
    'language' in value &&
    typeof value.language === 'string' &&
    'text' in value &&
    typeof value.text === 'string' &&
    'author_id' in value &&
    typeof value.author_id === 'string' &&
    'author_name' in value &&
    typeof value.author_name === 'string'
  );
}

/** Catalogue codes from `?languages=`, ignoring unknown and duplicate values. */
export function parsePreviewLanguages(request: Request): LanguageCode[] {
  const raw = new URL(request.url).searchParams.get('languages');
  if (raw === null || raw === '') {
    return [];
  }

  const seen = new Set<LanguageCode>();
  const languages: LanguageCode[] = [];
  for (const part of raw.split(',')) {
    const code = part.trim();
    if (!isLanguageCode(code) || seen.has(code)) {
      continue;
    }
    seen.add(code);
    languages.push(code);
    if (languages.length >= LANGUAGE_CODES.length) {
      break;
    }
  }
  return languages;
}

function previewsFor(
  ranked: readonly TranslationCandidate[],
  languages: readonly LanguageCode[],
): TranslationPreview[] {
  const previews: TranslationPreview[] = [];
  for (const language of languages) {
    const match = ranked.find((candidate) => candidate.language === language);
    if (match) {
      previews.push({
        id: match.id,
        language: match.language,
        text: match.text,
      });
    }
  }
  return previews;
}

export async function getRegions(
  env: Env,
  illustId: string,
  languages: readonly LanguageCode[] = [],
): Promise<Response> {
  if (languages.length === 0) {
    const result = await env.DB.prepare(REGIONS_SQL)
      .bind(illustId)
      .all<RegionRow>();
    return json(result.results.map(toRegion));
  }

  const cutoff = eligibleCutoff();
  const [regionResult, candidateResult] = await env.DB.batch([
    env.DB.prepare(REGIONS_SQL).bind(illustId),
    candidateQuery(
      env,
      `c.region_id IN (
         SELECT id FROM regions
         WHERE illust_id = ? AND deleted_at IS NULL
       )`,
      cutoff,
      '',
      illustId,
    ),
  ]);

  const regions = (regionResult?.results ?? [])
    .filter(isRegionRow)
    .map(toRegion);
  const rankedByRegion = new Map<string, TranslationCandidate[]>();
  for (const row of (candidateResult?.results ?? []).filter(
    isCandidateVoteRow,
  )) {
    const list = rankedByRegion.get(row.region_id) ?? [];
    list.push(toCandidate(row, false));
    rankedByRegion.set(row.region_id, list);
  }

  return json(
    regions.map((region) => ({
      ...region,
      previews: previewsFor(
        rankCandidates(rankedByRegion.get(region.id) ?? []),
        languages,
      ),
    })),
  );
}

export async function getTranslations(
  env: Env,
  illustId: string,
  regionId: string,
  user: SessionUser | null,
): Promise<Response> {
  const region = await env.DB.prepare(
    `SELECT id FROM regions
     WHERE id = ? AND illust_id = ? AND deleted_at IS NULL`,
  )
    .bind(regionId, illustId)
    .first<{ id: string }>();

  if (!region) {
    return error('not_found', 404);
  }

  const cutoff = eligibleCutoff();
  const result = await candidateQuery(
    env,
    'c.region_id = ?',
    cutoff,
    user?.id ?? '',
    regionId,
  ).all<CandidateVoteRow>();

  const ranked = rankCandidates(
    result.results.map((row) => toCandidate(row, user !== null)),
  );

  return json(ranked);
}
