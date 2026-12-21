import { requireUser } from './auth';
import { randomId } from './crypto';
import type { Env } from './env';
import { empty, error } from './http';

export type ModerationAction =
  'delete_region' | 'delete_candidate' | 'timeout' | 'ban' | 'lift';

export type ModerationTarget = 'region' | 'candidate' | 'user';

type RegionOwner = {
  id: string;
  author_id: string | null;
};

type CandidateOwner = {
  id: string;
  author_id: string;
};

function nowIso(): string {
  return new Date().toISOString();
}

export async function recordAction(
  env: Env,
  actorId: string,
  action: ModerationAction,
  targetType: ModerationTarget,
  targetId: string,
  until: string | null = null,
): Promise<void> {
  await env.DB.prepare(
    `INSERT INTO moderation_actions
      (id, actor_id, action, target_type, target_id, until, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
  )
    .bind(randomId(), actorId, action, targetType, targetId, until, nowIso())
    .run();
}

export async function deleteCandidate(
  request: Request,
  env: Env,
  candidateId: string,
): Promise<Response> {
  const user = await requireUser(request, env);
  if (user instanceof Response) {
    return user;
  }

  const candidate = await env.DB.prepare(
    `SELECT id, author_id FROM candidates
     WHERE id = ? AND deleted_at IS NULL`,
  )
    .bind(candidateId)
    .first<CandidateOwner>();

  if (!candidate) {
    return error('not_found', 404);
  }

  const isAuthor = candidate.author_id === user.id;
  if (!isAuthor && user.role !== 'moderator') {
    return error('forbidden', 403);
  }

  const stamped = nowIso();
  await env.DB.prepare(
    `UPDATE candidates SET deleted_at = ?, deleted_by = ?
     WHERE id = ? AND deleted_at IS NULL`,
  )
    .bind(stamped, user.id, candidateId)
    .run();
  await recordAction(
    env,
    user.id,
    'delete_candidate',
    'candidate',
    candidateId,
  );

  return empty();
}

export async function deleteRegion(
  request: Request,
  env: Env,
  regionId: string,
): Promise<Response> {
  const user = await requireUser(request, env);
  if (user instanceof Response) {
    return user;
  }

  const region = await env.DB.prepare(
    `SELECT id, author_id FROM regions
     WHERE id = ? AND deleted_at IS NULL`,
  )
    .bind(regionId)
    .first<RegionOwner>();

  if (!region) {
    return error('not_found', 404);
  }

  const isModerator = user.role === 'moderator';
  const isAuthor = region.author_id === user.id;
  if (!isModerator && !isAuthor) {
    return error('forbidden', 403);
  }

  if (!isModerator) {
    const remaining = await env.DB.prepare(
      `SELECT id FROM candidates
       WHERE region_id = ? AND deleted_at IS NULL
       LIMIT 1`,
    )
      .bind(regionId)
      .first<{ id: string }>();
    if (remaining) {
      return error('region_has_translations', 409);
    }
  }

  const stamped = nowIso();
  await env.DB.prepare(
    `UPDATE regions SET deleted_at = ?, deleted_by = ?
     WHERE id = ? AND deleted_at IS NULL`,
  )
    .bind(stamped, user.id, regionId)
    .run();
  await recordAction(env, user.id, 'delete_region', 'region', regionId);

  return empty();
}
