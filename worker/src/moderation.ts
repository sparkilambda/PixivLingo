import { isRecord } from '../../src/lib/guards';
import {
  RESTRICTION_KINDS,
  type NormalizedBox,
  type RestrictionKind,
} from '../../src/lib/types';
import type { SessionUser } from './auth';
import { parseBox } from './box';
import { randomId } from './crypto';
import type { Env } from './env';
import { empty, error, json, nowIso, readJsonBody } from './http';

export type ModerationAction =
  | 'delete_region'
  | 'delete_candidate'
  | 'timeout'
  | 'ban'
  | 'lift'
  | 'edit_region'
  | 'dismiss_report'
  | 'resolve_report'
  | 'apply_report'
  | 'clear_profile';

export type ModerationTarget = 'region' | 'candidate' | 'user' | 'report';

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

export { RESTRICTION_KINDS, type RestrictionKind };

const DAY_MS = 24 * 60 * 60 * 1000;
const MAX_TEXT_LENGTH = 2000;

function parseOriginal(value: unknown): string | null {
  if (typeof value !== 'string') {
    return null;
  }
  const text = value.trim();
  if (text.length < 1 || text.length > MAX_TEXT_LENGTH) {
    return null;
  }
  return text;
}

function parseRestrictionKind(value: unknown): RestrictionKind | null {
  return RESTRICTION_KINDS.find((kind) => kind === value) ?? null;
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

export function auditStatement(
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

export async function writeWithAudit(
  env: Env,
  update: D1PreparedStatement,
  audit: D1PreparedStatement,
  extra: D1PreparedStatement[] = [],
): Promise<number> {
  const results = await env.DB.batch([update, audit, ...extra]);
  return results[0]?.meta.changes ?? 0;
}

export async function writeBatch(
  env: Env,
  statements: D1PreparedStatement[],
): Promise<D1Result[]> {
  return env.DB.batch(statements);
}

export async function deleteCandidate(
  env: Env,
  candidateId: string,
  user: SessionUser,
): Promise<Response> {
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
  const statements = candidateDeleteStatements(env, candidateId, user, stamped);
  await writeWithAudit(env, statements.update, statements.audit);

  return empty();
}

export function candidateDeleteStatements(
  env: Env,
  candidateId: string,
  user: SessionUser,
  stamped: string,
  extraWhere = '',
  extraBinds: unknown[] = [],
): { update: D1PreparedStatement; audit: D1PreparedStatement } {
  return {
    update: env.DB.prepare(
      `UPDATE candidates SET deleted_at = ?, deleted_by = ?
       WHERE id = ? AND deleted_at IS NULL${extraWhere}`,
    ).bind(stamped, user.id, candidateId, ...extraBinds),
    audit: auditStatement(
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
  };
}

export async function deleteRegion(
  env: Env,
  regionId: string,
  user: SessionUser,
): Promise<Response> {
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

export type RegionEdit = {
  original?: string;
  box?: NormalizedBox;
};

export function parseRegionEdit(body: unknown): RegionEdit | null {
  if (!isRecord(body)) {
    return null;
  }

  const edit: RegionEdit = {};
  if ('original' in body) {
    const original = parseOriginal(body.original);
    if (!original) {
      return null;
    }
    edit.original = original;
  }
  if ('box' in body) {
    const box = parseBox(body.box);
    if (!box) {
      return null;
    }
    edit.box = box;
  }
  if (edit.original === undefined && edit.box === undefined) {
    return null;
  }
  return edit;
}

const AUTHOR_NO_TRANSLATIONS = `NOT EXISTS (
  SELECT 1 FROM candidates
  WHERE region_id = ? AND deleted_at IS NULL
)`;

export async function editRegion(
  request: Request,
  env: Env,
  regionId: string,
  user: SessionUser,
): Promise<Response> {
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

  const edit = parseRegionEdit(await readJsonBody(request));
  if (!edit) {
    return error('invalid', 400);
  }

  const authorGuard = isModerator ? '' : ` AND ${AUTHOR_NO_TRANSLATIONS}`;
  const authorBinds = isModerator ? [] : [regionId];
  const stamped = nowIso();
  const statements = regionEditStatements(
    env,
    regionId,
    edit,
    user,
    stamped,
    authorGuard,
    authorBinds,
  );
  const changes = await writeWithAudit(
    env,
    statements.update,
    statements.audit,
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

export function regionEditStatements(
  env: Env,
  regionId: string,
  edit: RegionEdit,
  user: SessionUser,
  stamped: string,
  extraWhere = '',
  extraBinds: unknown[] = [],
): { update: D1PreparedStatement; audit: D1PreparedStatement } {
  const assignments: string[] = [];
  const values: unknown[] = [];
  const matches: string[] = ['id = ?', 'deleted_at IS NULL'];
  const matchBinds: unknown[] = [regionId];

  if (edit.original !== undefined) {
    assignments.push('original = ?');
    values.push(edit.original);
    matches.push('original = ?');
    matchBinds.push(edit.original);
  }
  if (edit.box) {
    assignments.push('x = ?', 'y = ?', 'width = ?', 'height = ?');
    values.push(edit.box.x, edit.box.y, edit.box.width, edit.box.height);
    matches.push('x = ?', 'y = ?', 'width = ?', 'height = ?');
    matchBinds.push(edit.box.x, edit.box.y, edit.box.width, edit.box.height);
  }

  return {
    update: env.DB.prepare(
      `UPDATE regions SET ${assignments.join(', ')}
       WHERE id = ? AND deleted_at IS NULL${extraWhere}`,
    ).bind(...values, regionId, ...extraBinds),
    audit: auditStatement(
      env,
      user.id,
      'edit_region',
      'region',
      regionId,
      stamped,
      `SELECT 1 FROM regions
       WHERE ${matches.join(' AND ')}${extraWhere}`,
      [...matchBinds, ...extraBinds],
    ),
  };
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
  actor: SessionUser,
): Promise<Response> {
  const target = await loadRestrictionTarget(env, userId);
  if (!target) {
    return error('not_found', 404);
  }
  if (cannotRestrict(actor, target)) {
    return error('cannot_restrict', 403);
  }

  const body = await readJsonBody(request);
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
  env: Env,
  userId: string,
  actor: SessionUser,
): Promise<Response> {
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
