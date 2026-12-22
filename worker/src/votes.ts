import { requireUser } from './auth';
import type { Env } from './env';
import { empty, error, json } from './http';

/** Votes from accounts younger than this are stored but not counted. */
export const ACCOUNT_AGE_MS = 72 * 60 * 60 * 1000;
/** Maximum vote writes (put, change, or clear) per user per rolling hour. */
export const VOTE_RATE_LIMIT = 60;
const VOTE_RATE_WINDOW_MS = 60 * 60 * 1000;

type CandidateOwner = {
  id: string;
  author_id: string;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

async function readJson(request: Request): Promise<unknown> {
  try {
    const value: unknown = await request.json();
    return value;
  } catch {
    return null;
  }
}

function parseVoteValue(value: unknown): 1 | -1 | null {
  return value === 1 || value === -1 ? value : null;
}

function nowIso(now = Date.now()): string {
  return new Date(now).toISOString();
}

export function voteCounts(createdAt: string, now = Date.now()): boolean {
  const created = Date.parse(createdAt);
  return Number.isFinite(created) && now - created >= ACCOUNT_AGE_MS;
}

async function loadCandidate(
  env: Env,
  candidateId: string,
): Promise<CandidateOwner | null> {
  return env.DB.prepare(
    `SELECT c.id, c.author_id
     FROM candidates c
     JOIN regions r ON r.id = c.region_id
     WHERE c.id = ?
       AND c.deleted_at IS NULL
       AND r.deleted_at IS NULL`,
  )
    .bind(candidateId)
    .first<CandidateOwner>();
}

async function recentVoteWrites(
  env: Env,
  userId: string,
  now: number,
): Promise<number> {
  const since = nowIso(now - VOTE_RATE_WINDOW_MS);
  const row = await env.DB.prepare(
    `SELECT COUNT(*) AS n FROM vote_writes WHERE user_id = ? AND at >= ?`,
  )
    .bind(userId, since)
    .first<{ n: number }>();
  return row?.n ?? 0;
}

function voteWriteStatement(
  env: Env,
  userId: string,
  at: string,
): D1PreparedStatement {
  return env.DB.prepare(
    `INSERT INTO vote_writes (user_id, at) VALUES (?, ?)`,
  ).bind(userId, at);
}

export async function putVote(
  request: Request,
  env: Env,
  candidateId: string,
): Promise<Response> {
  const user = await requireUser(request, env);
  if (user instanceof Response) {
    return user;
  }

  const candidate = await loadCandidate(env, candidateId);
  if (!candidate) {
    return error('not_found', 404);
  }
  if (candidate.author_id === user.id) {
    return error('own_candidate', 403);
  }

  const body = await readJson(request);
  const value = isRecord(body) ? parseVoteValue(body.value) : null;
  if (value === null) {
    return error('invalid_vote', 400);
  }

  const now = Date.now();
  if ((await recentVoteWrites(env, user.id, now)) >= VOTE_RATE_LIMIT) {
    return error('rate_limited', 429);
  }

  const stamped = nowIso(now);
  await env.DB.batch([
    env.DB.prepare(
      `INSERT INTO votes (candidate_id, user_id, value, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(candidate_id, user_id) DO UPDATE SET
         value = excluded.value,
         updated_at = excluded.updated_at`,
    ).bind(candidateId, user.id, value, stamped, stamped),
    voteWriteStatement(env, user.id, stamped),
  ]);

  return json({ counted: voteCounts(user.created_at, now) });
}

export async function clearVote(
  request: Request,
  env: Env,
  candidateId: string,
): Promise<Response> {
  const user = await requireUser(request, env);
  if (user instanceof Response) {
    return user;
  }

  const candidate = await loadCandidate(env, candidateId);
  if (!candidate) {
    return error('not_found', 404);
  }
  if (candidate.author_id === user.id) {
    return error('own_candidate', 403);
  }

  const now = Date.now();
  if ((await recentVoteWrites(env, user.id, now)) >= VOTE_RATE_LIMIT) {
    return error('rate_limited', 429);
  }

  const stamped = nowIso(now);
  await env.DB.batch([
    env.DB.prepare(
      `DELETE FROM votes WHERE candidate_id = ? AND user_id = ?`,
    ).bind(candidateId, user.id),
    voteWriteStatement(env, user.id, stamped),
  ]);

  return empty();
}
