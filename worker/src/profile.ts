import { parseBio } from '../../src/lib/bio';
import { isRecord, oneOf, parseRole } from '../../src/lib/guards';
import {
  normalizeProfileLinks,
  PROFILE_PLATFORMS,
  type NormalizedProfileLink,
} from '../../src/lib/profile-links';
import {
  PROFILE_ACTIVITY_LIMIT,
  type ProfileActivity,
} from '../../src/lib/types';
import type { ResolvedSession, SessionUser } from './auth';
import type { Env } from './env';
import { error, json, nowIso, readJsonBody } from './http';
import { restrictedResponse, restrictionUntil } from './moderation';

export { PROFILE_ACTIVITY_LIMIT };

export const PROFILE_CHANGE_RATE_LIMIT = 10;
const PROFILE_CHANGE_RATE_WINDOW_MS = 60 * 60 * 1000;

const PROFILE_VISIBILITIES = ['private', 'public'] as const;
type ProfileVisibility = (typeof PROFILE_VISIBILITIES)[number];

type ViewerLevel = 'owner' | 'moderator' | 'public' | 'private';

type UserRow = {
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

function viewerLevel(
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

function parseVisibility(value: string): ProfileVisibility {
  return oneOf(PROFILE_VISIBILITIES, value) ? value : 'private';
}

async function loadUser(env: Env, userId: string): Promise<UserRow | null> {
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
): Promise<{ regions: number; translations: number }> {
  const [regionCount, translationCount] = await Promise.all([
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
  ]);
  return {
    regions: regionCount?.count ?? 0,
    translations: translationCount?.count ?? 0,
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
  const [counts, links, activity] = await Promise.all([
    loadCounts(env, user.id),
    loadLinks(env, user.id),
    activityHidden ? Promise.resolve([]) : loadActivity(env, user.id),
  ]);

  const until = restrictionUntil(user);
  return json({
    id: user.id,
    username: user.username,
    displayName: user.display_name,
    role: parseRole(user.role),
    joinedAt: user.created_at,
    counts,
    restriction: privileged && until ? { until } : null,
    activity,
    bio: user.bio,
    links,
    visibility,
    hideActivity,
    activityHidden,
  });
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
