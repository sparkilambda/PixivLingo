import { deriveTags } from '../../src/lib/tags';
import { parseBio } from '../../src/lib/bio';
import { isRecord, oneOf, parseRole } from '../../src/lib/guards';
import { parsePostMeta } from '../../src/lib/posts';
import {
  normalizeProfileLinks,
  PROFILE_PLATFORMS,
  type NormalizedProfileLink,
} from '../../src/lib/profile-links';
import {
  BROWSE_PAGE_SIZE,
  PROFILE_ACTIVITY_LIMIT,
  type BrowseTranslatedEntry,
  type PostMeta,
  type ProfileActivity,
} from '../../src/lib/types';
import type { ResolvedSession, SessionUser } from './auth';
import { languagesByIllust } from './browse';
import type { Env } from './env';
import { error, json, nowIso, readJsonBody } from './http';
import { loadProfileAchievements } from './achievements';
import { followCounts, isFollowing } from './follows';
import {
  auditStatement,
  restrictedResponse,
  restrictionUntil,
  writeBatch,
} from './moderation';

export { PROFILE_ACTIVITY_LIMIT };

export const PROFILE_CHANGE_RATE_LIMIT = 10;
export const PROFILE_WORKS_PAGE_SIZE = BROWSE_PAGE_SIZE;
export const DELETED_CONTRIBUTIONS_LIMIT = 50;
const PROFILE_CHANGE_RATE_WINDOW_MS = 60 * 60 * 1000;

const PROFILE_VISIBILITIES = ['private', 'public'] as const;
export type ProfileVisibility = (typeof PROFILE_VISIBILITIES)[number];

export type ViewerLevel = 'owner' | 'moderator' | 'public' | 'private';

export type UserRow = {
  id: string;
  username: string;
  display_name: string | null;
  role: string;
  created_at: string;
  timeout_until: string | null;
  banned_at: string | null;
  bio: string | null;
  profile_visibility: string;
  hide_activity: number;
};

type CountRow = {
  count: number;
};

type ActivityRow = {
  kind: 'region' | 'translation';
  id: string;
  illust_id: string;
  region_id: string;
  language: string | null;
  text: string;
  created_at: string;
};

type LinkRow = {
  url: string;
  platform: string | null;
};

export function viewerLevel(
  caller: SessionUser | null,
  userId: string,
  visibility: ProfileVisibility,
): ViewerLevel {
  if (caller?.id === userId) {
    return 'owner';
  }
  if (caller?.role === 'moderator') {
    return 'moderator';
  }
  if (visibility === 'public') {
    return 'public';
  }
  return 'private';
}

function toActivity(row: ActivityRow): ProfileActivity {
  return {
    kind: row.kind,
    id: row.id,
    illustId: row.illust_id,
    regionId: row.region_id,
    ...(row.language ? { language: row.language } : {}),
    text: row.text,
    createdAt: row.created_at,
  };
}

export function parseVisibility(value: string): ProfileVisibility {
  return oneOf(PROFILE_VISIBILITIES, value) ? value : 'private';
}

export async function loadUser(
  env: Env,
  userId: string,
): Promise<UserRow | null> {
  return env.DB.prepare(
    `SELECT id, username, display_name, role, created_at, timeout_until, banned_at,
            bio, profile_visibility, hide_activity
     FROM users WHERE id = ?`,
  )
    .bind(userId)
    .first<UserRow>();
}

async function loadLinks(
  env: Env,
  userId: string,
): Promise<{ url: string; platform: string | null }[]> {
  const rows = await env.DB.prepare(
    `SELECT url, platform FROM user_links WHERE user_id = ? ORDER BY position`,
  )
    .bind(userId)
    .all<LinkRow>();
  return rows.results.map((row) => ({
    url: row.url,
    platform: oneOf(PROFILE_PLATFORMS, row.platform) ? row.platform : null,
  }));
}

async function loadCounts(
  env: Env,
  userId: string,
): Promise<{
  regions: number;
  translations: number;
  followers: number;
  following: number;
}> {
  const [regionCount, translationCount, follows] = await Promise.all([
    env.DB.prepare(
      `SELECT COUNT(*) AS count FROM regions
       WHERE author_id = ? AND deleted_at IS NULL`,
    )
      .bind(userId)
      .first<CountRow>(),
    env.DB.prepare(
      `SELECT COUNT(*) AS count
       FROM candidates c
       JOIN regions r ON r.id = c.region_id
       WHERE c.author_id = ? AND c.deleted_at IS NULL AND r.deleted_at IS NULL`,
    )
      .bind(userId)
      .first<CountRow>(),
    followCounts(env, userId),
  ]);
  return {
    regions: regionCount?.count ?? 0,
    translations: translationCount?.count ?? 0,
    followers: follows.followers,
    following: follows.following,
  };
}

async function loadActivity(
  env: Env,
  userId: string,
): Promise<ProfileActivity[]> {
  const activity = await env.DB.prepare(
    `SELECT kind, id, illust_id, region_id, language, text, created_at
     FROM (
       SELECT
         'region' AS kind,
         r.id AS id,
         r.illust_id AS illust_id,
         r.id AS region_id,
         NULL AS language,
         r.original AS text,
         r.created_at AS created_at
       FROM regions r
       WHERE r.author_id = ? AND r.deleted_at IS NULL
       UNION ALL
       SELECT
         'translation' AS kind,
         c.id AS id,
         r.illust_id AS illust_id,
         c.region_id AS region_id,
         c.language AS language,
         c.text AS text,
         c.created_at AS created_at
       FROM candidates c
       JOIN regions r ON r.id = c.region_id
       WHERE c.author_id = ? AND c.deleted_at IS NULL AND r.deleted_at IS NULL
     )
     ORDER BY created_at DESC, id DESC
     LIMIT ?`,
  )
    .bind(userId, userId, PROFILE_ACTIVITY_LIMIT)
    .all<ActivityRow>();
  return activity.results.map(toActivity);
}

export async function buildProfileResponse(
  env: Env,
  user: UserRow,
  caller: SessionUser | null,
): Promise<Response> {
  const visibility = parseVisibility(user.profile_visibility);
  const level = viewerLevel(caller, user.id, visibility);
  if (level === 'private') {
    return error('profile_private', 403);
  }

  const hideActivity = user.hide_activity === 1;
  const activityHidden = level === 'public' && hideActivity;
  const privileged = level === 'owner' || level === 'moderator';
  const [counts, links, activity, viewerFollows, achievements] =
    await Promise.all([
      loadCounts(env, user.id),
      loadLinks(env, user.id),
      activityHidden ? Promise.resolve([]) : loadActivity(env, user.id),
      !caller || caller.id === user.id
        ? Promise.resolve(null)
        : isFollowing(env, caller.id, user.id),
      loadProfileAchievements(env, user.id, !activityHidden),
    ]);

  const until = restrictionUntil(user);
  const payload: Record<string, unknown> = {
    id: user.id,
    username: user.username,
    displayName: user.display_name,
    role: parseRole(user.role),
    joinedAt: user.created_at,
    counts,
    achievements,
    tags: deriveTags(parseRole(user.role)),
    viewerFollows,
    restriction: privileged && until ? { until } : null,
    activity,
    bio: user.bio,
    links,
    visibility,
    hideActivity,
    activityHidden,
  };
  if (level === 'moderator') {
    payload.moderation = await loadModerationLists(env, user.id);
  }
  return json(payload);
}

export async function getProfile(
  env: Env,
  userId: string,
  caller: ResolvedSession | null,
): Promise<Response> {
  const user = await loadUser(env, userId);
  if (!user) {
    return error('not_found', 404);
  }
  return buildProfileResponse(env, user, caller);
}

async function recentProfileChanges(
  env: Env,
  userId: string,
  now: number,
): Promise<number> {
  const since = nowIso(now - PROFILE_CHANGE_RATE_WINDOW_MS);
  const row = await env.DB.prepare(
    `SELECT COUNT(*) AS n FROM profile_changes
     WHERE user_id = ? AND at >= ?`,
  )
    .bind(userId, since)
    .first<{ n: number }>();
  return row?.n ?? 0;
}

function parseHideActivity(value: unknown): boolean | null {
  if (typeof value === 'boolean') {
    return value;
  }
  return null;
}

export async function patchProfile(
  request: Request,
  env: Env,
  userId: string,
  caller: SessionUser,
): Promise<Response> {
  if (caller.id !== userId) {
    return error('forbidden', 403);
  }

  const body = await readJsonBody(request);
  if (!isRecord(body)) {
    return error('invalid', 400);
  }

  const hasBio = 'bio' in body;
  const hasLinks = 'links' in body;
  const hasVisibility = 'visibility' in body;
  const hasHideActivity = 'hideActivity' in body;
  if (!hasBio && !hasLinks && !hasVisibility && !hasHideActivity) {
    return error('invalid', 400);
  }

  let bio: string | null | undefined;
  if (hasBio) {
    const parsed = parseBio(body.bio === null ? '' : body.bio);
    if (!parsed.ok) {
      return error('invalid_bio', 400);
    }
    bio = parsed.bio;
  }

  let links: NormalizedProfileLink[] | undefined;
  if (hasLinks) {
    if (!Array.isArray(body.links)) {
      return error('invalid', 400);
    }
    const parsed = normalizeProfileLinks(body.links);
    if (!parsed.ok) {
      if (parsed.index !== undefined) {
        return json({ error: parsed.error, index: parsed.index }, 400);
      }
      return error(parsed.error, 400);
    }
    links = parsed.links;
  }

  let visibility: ProfileVisibility | undefined;
  if (hasVisibility) {
    if (!oneOf(PROFILE_VISIBILITIES, body.visibility)) {
      return error('invalid', 400);
    }
    visibility = body.visibility;
  }

  let hideActivity: boolean | undefined;
  if (hasHideActivity) {
    const parsed = parseHideActivity(body.hideActivity);
    if (parsed === null) {
      return error('invalid', 400);
    }
    hideActivity = parsed;
  }

  const user = await loadUser(env, userId);
  if (!user) {
    return error('not_found', 404);
  }

  if (hasBio || hasLinks) {
    const until = restrictionUntil(caller);
    if (until) {
      return restrictedResponse(until);
    }
    const now = Date.now();
    if (
      (await recentProfileChanges(env, userId, now)) >=
      PROFILE_CHANGE_RATE_LIMIT
    ) {
      return error('rate_limited', 429);
    }
  }

  const statements: D1PreparedStatement[] = [];
  if (hasBio || visibility !== undefined || hideActivity !== undefined) {
    statements.push(
      env.DB.prepare(
        `UPDATE users
         SET bio = CASE WHEN ? THEN ? ELSE bio END,
             profile_visibility = COALESCE(?, profile_visibility),
             hide_activity = COALESCE(?, hide_activity)
         WHERE id = ?`,
      ).bind(
        hasBio ? 1 : 0,
        hasBio ? (bio ?? null) : null,
        visibility ?? null,
        hideActivity === undefined ? null : hideActivity ? 1 : 0,
        userId,
      ),
    );
  }

  if (links) {
    statements.push(
      env.DB.prepare(`DELETE FROM user_links WHERE user_id = ?`).bind(userId),
    );
    for (const [position, link] of links.entries()) {
      statements.push(
        env.DB.prepare(
          `INSERT INTO user_links (user_id, position, url, platform)
           VALUES (?, ?, ?, ?)`,
        ).bind(userId, position, link.url, link.platform),
      );
    }
  }

  if (hasBio || hasLinks) {
    statements.push(
      env.DB.prepare(
        `INSERT INTO profile_changes (user_id, at) VALUES (?, ?)`,
      ).bind(userId, nowIso()),
    );
  }

  if (statements.length > 0) {
    await env.DB.batch(statements);
  }

  const updated = await loadUser(env, userId);
  if (!updated) {
    return error('not_found', 404);
  }
  return buildProfileResponse(env, updated, caller);
}

type PostJoin = {
  title: string | null;
  artist_name: string | null;
  artist_id: string | null;
  r18: number | null;
};

type WorkRow = PostJoin & {
  illust_id: string;
  last_translated_at: string;
};

type DeletedRow = {
  kind: 'region' | 'translation';
  id: string;
  illust_id: string;
  text: string;
  deleted_at: string;
  deleted_by: string | null;
  author_id: string | null;
  deleter_name: string | null;
};

type RestrictionRow = {
  action: string;
  until: string | null;
  created_at: string;
  actor_id: string;
  actor_name: string;
};

function parseTimeCursor(
  value: string | null,
): { at: string; id: string } | null {
  if (!value) {
    return null;
  }
  const split = value.indexOf('|');
  if (split <= 0 || split === value.length - 1) {
    return null;
  }
  return { at: value.slice(0, split), id: value.slice(split + 1) };
}

function postFromRow(row: PostJoin): PostMeta | null {
  if (
    row.title === null ||
    row.artist_name === null ||
    (row.r18 !== 0 && row.r18 !== 1)
  ) {
    return null;
  }
  return parsePostMeta({
    title: row.title,
    artistName: row.artist_name,
    artistId: row.artist_id,
    r18: row.r18 === 1,
  });
}

async function loadModerationLists(
  env: Env,
  userId: string,
): Promise<{
  deleted: {
    kind: 'region' | 'translation';
    id: string;
    illustId: string;
    text: string;
    deletedAt: string;
    deletedBy: string;
  }[];
  restrictions: {
    action: string;
    until: string | null;
    createdAt: string;
    moderator: { id: string; name: string };
  }[];
}> {
  const [deleted, restrictions] = await Promise.all([
    env.DB.prepare(
      `SELECT kind, id, illust_id, text, deleted_at, deleted_by, author_id, deleter_name
       FROM (
         SELECT
           'region' AS kind,
           r.id AS id,
           r.illust_id AS illust_id,
           r.original AS text,
           r.deleted_at AS deleted_at,
           r.deleted_by AS deleted_by,
           r.author_id AS author_id,
           COALESCE(u.display_name, u.username) AS deleter_name
         FROM regions r
         LEFT JOIN users u ON u.id = r.deleted_by
         WHERE r.author_id = ? AND r.deleted_at IS NOT NULL
         UNION ALL
         SELECT
           'translation' AS kind,
           c.id AS id,
           r.illust_id AS illust_id,
           c.text AS text,
           c.deleted_at AS deleted_at,
           c.deleted_by AS deleted_by,
           c.author_id AS author_id,
           COALESCE(u.display_name, u.username) AS deleter_name
         FROM candidates c
         JOIN regions r ON r.id = c.region_id
         LEFT JOIN users u ON u.id = c.deleted_by
         WHERE c.author_id = ? AND c.deleted_at IS NOT NULL
       )
       ORDER BY deleted_at DESC, id DESC
       LIMIT ?`,
    )
      .bind(userId, userId, DELETED_CONTRIBUTIONS_LIMIT)
      .all<DeletedRow>(),
    env.DB.prepare(
      `SELECT
         a.action AS action,
         a.until AS until,
         a.created_at AS created_at,
         a.actor_id AS actor_id,
         COALESCE(u.display_name, u.username, a.actor_id) AS actor_name
       FROM moderation_actions a
       LEFT JOIN users u ON u.id = a.actor_id
       WHERE a.target_type = 'user' AND a.target_id = ?
         AND a.action IN ('timeout', 'ban', 'lift', 'clear_profile')
       ORDER BY a.created_at DESC, a.id DESC`,
    )
      .bind(userId)
      .all<RestrictionRow>(),
  ]);

  return {
    deleted: deleted.results.map((row) => ({
      kind: row.kind,
      id: row.id,
      illustId: row.illust_id,
      text: row.text,
      deletedAt: row.deleted_at,
      deletedBy:
        row.deleted_by && row.author_id && row.deleted_by === row.author_id
          ? 'Author'
          : (row.deleter_name ?? row.deleted_by ?? 'Unknown'),
    })),
    restrictions: restrictions.results.map((row) => ({
      action: row.action,
      until: row.until,
      createdAt: row.created_at,
      moderator: { id: row.actor_id, name: row.actor_name },
    })),
  };
}

export async function listProfileWorks(
  request: Request,
  env: Env,
  userId: string,
  caller: ResolvedSession | null,
): Promise<Response> {
  const user = await loadUser(env, userId);
  if (!user) {
    return error('not_found', 404);
  }

  const visibility = parseVisibility(user.profile_visibility);
  const level = viewerLevel(caller, user.id, visibility);
  if (level === 'private') {
    return error('profile_private', 403);
  }

  const hideActivity = user.hide_activity === 1;
  if (level === 'public' && hideActivity) {
    return json({ entries: [], nextCursor: null });
  }

  const url = new URL(request.url);
  const cursorValue = url.searchParams.get('cursor');
  const cursor = parseTimeCursor(cursorValue);
  if (cursorValue && !cursor) {
    return error('invalid', 400);
  }

  const grouped = `SELECT
      r.illust_id AS illust_id,
      MAX(c.created_at) AS last_translated_at,
      p.title AS title,
      p.artist_name AS artist_name,
      p.artist_id AS artist_id,
      p.r18 AS r18
    FROM candidates c
    JOIN regions r ON r.id = c.region_id
    LEFT JOIN posts p ON p.illust_id = r.illust_id
    WHERE c.author_id = ?
      AND c.deleted_at IS NULL
      AND r.deleted_at IS NULL
    GROUP BY r.illust_id`;

  const limit = PROFILE_WORKS_PAGE_SIZE + 1;
  const sql = cursor
    ? `SELECT * FROM (${grouped})
       WHERE last_translated_at < ? OR (last_translated_at = ? AND illust_id < ?)
       ORDER BY last_translated_at DESC, illust_id DESC
       LIMIT ?`
    : `SELECT * FROM (${grouped})
       ORDER BY last_translated_at DESC, illust_id DESC
       LIMIT ?`;

  const statement = cursor
    ? env.DB.prepare(sql).bind(userId, cursor.at, cursor.at, cursor.id, limit)
    : env.DB.prepare(sql).bind(userId, limit);

  const result = await statement.all<WorkRow>();
  const rows = result.results;
  const pageRows = rows.slice(0, PROFILE_WORKS_PAGE_SIZE);
  const languages = await languagesByIllust(
    env,
    pageRows.map((row) => row.illust_id),
  );
  const entries: BrowseTranslatedEntry[] = pageRows.map((row) => ({
    illustId: row.illust_id,
    post: postFromRow(row),
    languages: languages.get(row.illust_id) ?? [],
    lastTranslatedAt: row.last_translated_at,
  }));
  const last = pageRows[pageRows.length - 1];
  return json({
    entries,
    nextCursor:
      rows.length > PROFILE_WORKS_PAGE_SIZE && last
        ? `${last.last_translated_at}|${last.illust_id}`
        : null,
  });
}

export async function clearProfileAbout(
  env: Env,
  userId: string,
  actor: SessionUser,
): Promise<Response> {
  const target = await env.DB.prepare(`SELECT id, role FROM users WHERE id = ?`)
    .bind(userId)
    .first<{ id: string; role: string }>();
  if (!target) {
    return error('not_found', 404);
  }
  if (target.id === actor.id || target.role === 'moderator') {
    return error('cannot_restrict', 403);
  }

  const stamped = nowIso();
  await writeBatch(env, [
    env.DB.prepare(`UPDATE users SET bio = NULL WHERE id = ?`).bind(userId),
    env.DB.prepare(`DELETE FROM user_links WHERE user_id = ?`).bind(userId),
    auditStatement(
      env,
      actor.id,
      'clear_profile',
      'user',
      userId,
      stamped,
      `SELECT 1 FROM users WHERE id = ?`,
      [userId],
    ),
  ]);

  return json({ ok: true });
}
