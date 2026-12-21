import { findUser } from './auth';
import type { Env } from './env';
import { error, json } from './http';
import { restrictionUntil } from './moderation';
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
  upvotes: number | null;
  downvotes: number | null;
  my_vote: number | null;
  author_timeout_until: string | null;
  author_banned_at: string | null;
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
    authorId: row.author_id,
  };
}

function eligibleCutoff(now = Date.now()): string {
  return new Date(now - ACCOUNT_AGE_MS).toISOString();
}

function toCandidate(
  row: CandidateVoteRow,
  signedIn: boolean,
  moderator: boolean,
) {
  const upvotes = row.upvotes ?? 0;
  const downvotes = row.downvotes ?? 0;
  const candidate = {
    id: row.id,
    regionId: row.region_id,
    language: row.language,
    text: row.text,
    upvotes,
    downvotes,
    score: wilsonLowerBound(upvotes, downvotes),
    authorId: row.author_id,
  };

  const withVote = signedIn
    ? {
        ...candidate,
        myVote: row.my_vote === 1 || row.my_vote === -1 ? row.my_vote : null,
      }
    : candidate;

  if (!moderator) {
    return withVote;
  }

  const until = restrictionUntil({
    timeout_until: row.author_timeout_until,
    banned_at: row.author_banned_at,
  });
  return {
    ...withVote,
    authorRestriction: until ? { until } : null,
  };
}

export async function getRegions(
  env: Env,
  illustId: string,
): Promise<Response> {
  const result = await env.DB.prepare(
    `SELECT id, illust_id, page_index, x, y, width, height, original, author_id
     FROM regions
     WHERE illust_id = ? AND deleted_at IS NULL
     ORDER BY page_index ASC, id ASC`,
  )
    .bind(illustId)
    .all<RegionRow>();

  return json(result.results.map(toRegion));
}

export async function getTranslations(
  request: Request,
  env: Env,
  illustId: string,
  regionId: string,
): Promise<Response> {
  const region = await env.DB.prepare(
    `SELECT id FROM regions
     WHERE id = ? AND illust_id = ? AND deleted_at IS NULL`,
  )
    .bind(regionId, illustId)
    .first<{ id: string }>();

  if (!region) {
    return json([]);
  }

  const user = await findUser(request, env);
  const cutoff = eligibleCutoff();
  const result = await env.DB.prepare(
    `SELECT
       c.id,
       c.region_id,
       c.language,
       c.text,
       c.author_id,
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
       MAX(CASE WHEN v.user_id = ? THEN v.value END) AS my_vote,
       author.timeout_until AS author_timeout_until,
       author.banned_at AS author_banned_at
     FROM candidates c
     LEFT JOIN votes v ON v.candidate_id = c.id
     LEFT JOIN users u ON u.id = v.user_id
     LEFT JOIN users author ON author.id = c.author_id
     WHERE c.region_id = ? AND c.deleted_at IS NULL
     GROUP BY c.id`,
  )
    .bind(cutoff, cutoff, user?.id ?? '', regionId)
    .all<CandidateVoteRow>();

  const moderator = user?.role === 'moderator';
  const ranked = rankCandidates(
    result.results.map((row) => {
      const candidate = toCandidate(row, user !== null, moderator);
      return {
        ...candidate,
        downvotes: candidate.downvotes,
      };
    }),
  );

  return json(ranked);
}

export function methodNotAllowed(): Response {
  return error('method_not_allowed', 405);
}
