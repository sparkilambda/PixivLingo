import { requireModerator, requireUser, type SessionUser } from './auth';
import { randomId } from './crypto';
import type { Env } from './env';
import { empty, error, json } from './http';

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

type RestrictionTarget = {
  id: string;
  role: string;
};

export const RESTRICTION_KINDS = ['timeout_1d', 'timeout_7d', 'ban'] as const;
export type RestrictionKind = (typeof RESTRICTION_KINDS)[number];

const DAY_MS = 24 * 60 * 60 * 1000;

function nowIso(now = Date.now()): string {
  return new Date(now).toISOString();
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

async function readJson(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    return null;
  }
}

function parseRestrictionKind(value: unknown): RestrictionKind | null {
  return RESTRICTION_KINDS.includes(value as RestrictionKind)
    ? (value as RestrictionKind)
    : null;
}

/** Active submit restriction end time, `"permanent"`, or null when unrestricted. */
export function restrictionUntil(
  user: Pick<SessionUser, 'timeout_until' | 'banned_at'>,
  now = Date.now(),
): string | null {
  if (user.banned_at) {
    return 'permanent';
  }
  if (!user.timeout_until) {
    return null;
  }
  const until = Date.parse(user.timeout_until);
  if (!Number.isFinite(until) || until <= now) {
    return null;
  }
  return user.timeout_until;
}

export function restrictedResponse(until: string): Response {
  return json({ error: 'restricted', until }, 403);
}

function auditStatement(
  env: Env,
  actorId: string,
  action: ModerationAction,
  targetType: ModerationTarget,
  targetId: string,
  stamped: string,
  existsSql: string,
  existsBinds: unknown[],
  until: string | null = null,
): D1PreparedStatement {
  return env.DB.prepare(
    `INSERT INTO moderation_actions
      (id, actor_id, action, target_type, target_id, until, created_at)
     SELECT ?, ?, ?, ?, ?, ?, ?
     WHERE EXISTS (${existsSql})`,
  ).bind(
    randomId(),
    actorId,
    action,
    targetType,
    targetId,
    until,
    stamped,
    ...existsBinds,
  );
}

async function writeWithAudit(
  env: Env,
  update: D1PreparedStatement,
  audit: D1PreparedStatement,
): Promise<number> {
  const results = await env.DB.batch([update, audit]);
  return results[0]?.meta.changes ?? 0;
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
  await writeWithAudit(
    env,
    env.DB.prepare(
      `UPDATE candidates SET deleted_at = ?, deleted_by = ?
       WHERE id = ? AND deleted_at IS NULL`,
    ).bind(stamped, user.id, candidateId),
    auditStatement(
      env,
      user.id,
      'delete_candidate',
      'candidate',
      candidateId,
      stamped,
      `SELECT 1 FROM candidates
       WHERE id = ? AND deleted_at = ? AND deleted_by = ?`,
      [candidateId, stamped, user.id],
    ),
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

  const stamped = nowIso();
  const update = isModerator
    ? env.DB.prepare(
        `UPDATE regions SET deleted_at = ?, deleted_by = ?
         WHERE id = ? AND deleted_at IS NULL`,
      ).bind(stamped, user.id, regionId)
    : env.DB.prepare(
        `UPDATE regions SET deleted_at = ?, deleted_by = ?
         WHERE id = ? AND deleted_at IS NULL
           AND NOT EXISTS (
             SELECT 1 FROM candidates
             WHERE region_id = ? AND deleted_at IS NULL
           )`,
      ).bind(stamped, user.id, regionId, regionId);

  const changes = await writeWithAudit(
    env,
    update,
    auditStatement(
      env,
      user.id,
      'delete_region',
      'region',
      regionId,
      stamped,
      `SELECT 1 FROM regions
       WHERE id = ? AND deleted_at = ? AND deleted_by = ?`,
      [regionId, stamped, user.id],
    ),
  );

  if (changes === 0) {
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
    return error('not_found', 404);
  }

  return empty();
}

async function loadRestrictionTarget(
  env: Env,
  userId: string,
): Promise<RestrictionTarget | null> {
  return env.DB.prepare(`SELECT id, role FROM users WHERE id = ?`)
    .bind(userId)
    .first<RestrictionTarget>();
}

function cannotRestrict(
  actor: SessionUser,
  target: RestrictionTarget,
): boolean {
  return target.id === actor.id || target.role === 'moderator';
}

export async function putRestriction(
  request: Request,
  env: Env,
  userId: string,
): Promise<Response> {
  const actor = await requireModerator(request, env);
  if (actor instanceof Response) {
    return actor;
  }

  const target = await loadRestrictionTarget(env, userId);
  if (!target) {
    return error('not_found', 404);
  }
  if (cannotRestrict(actor, target)) {
    return error('cannot_restrict', 403);
  }

  const body = await readJson(request);
  const kind = isRecord(body) ? parseRestrictionKind(body.kind) : null;
  if (!kind) {
    return error('invalid_restriction', 400);
  }

  const now = Date.now();
  if (kind === 'ban') {
    const stamped = nowIso(now);
    await writeWithAudit(
      env,
      env.DB.prepare(
        `UPDATE users SET banned_at = ?, timeout_until = NULL WHERE id = ?`,
      ).bind(stamped, userId),
      auditStatement(
        env,
        actor.id,
        'ban',
        'user',
        userId,
        stamped,
        `SELECT 1 FROM users WHERE id = ? AND banned_at = ?`,
        [userId, stamped],
        'permanent',
      ),
    );
    return json({ until: 'permanent' });
  }

  const days = kind === 'timeout_1d' ? 1 : 7;
  const until = nowIso(now + days * DAY_MS);
  const stamped = nowIso(now);
  await writeWithAudit(
    env,
    env.DB.prepare(
      `UPDATE users SET timeout_until = ?, banned_at = NULL WHERE id = ?`,
    ).bind(until, userId),
    auditStatement(
      env,
      actor.id,
      'timeout',
      'user',
      userId,
      stamped,
      `SELECT 1 FROM users WHERE id = ? AND timeout_until = ?`,
      [userId, until],
      until,
    ),
  );
  return json({ until });
}

export async function liftRestriction(
  request: Request,
  env: Env,
  userId: string,
): Promise<Response> {
  const actor = await requireModerator(request, env);
  if (actor instanceof Response) {
    return actor;
  }

  const target = await loadRestrictionTarget(env, userId);
  if (!target) {
    return error('not_found', 404);
  }
  if (cannotRestrict(actor, target)) {
    return error('cannot_restrict', 403);
  }

  const stamped = nowIso();
  await writeWithAudit(
    env,
    env.DB.prepare(
      `UPDATE users SET timeout_until = NULL, banned_at = NULL WHERE id = ?`,
    ).bind(userId),
    auditStatement(
      env,
      actor.id,
      'lift',
      'user',
      userId,
      stamped,
      `SELECT 1 FROM users
       WHERE id = ? AND timeout_until IS NULL AND banned_at IS NULL`,
      [userId],
    ),
  );

  return empty();
}
