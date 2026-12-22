import { parseRole } from '../../src/lib/guards';
import type { Role } from '../../src/lib/types';
import type { SessionUser } from './auth';
import type { Env } from './env';
import { error, json } from './http';
import { restrictionUntil } from './moderation';

export const PROFILE_ACTIVITY_LIMIT = 20;

export type ProfileActivity = {
  kind: 'region' | 'translation';
  id: string;
  illustId: string;
  regionId: string;
  language?: string;
  text: string;
  createdAt: string | null;
};

export type UserProfile = {
  id: string;
  username: string;
  role: Role;
  joinedAt: string | null;
  counts: { regions: number; translations: number };
  restriction: { until: string } | null;
  activity: ProfileActivity[];
};

type UserRow = {
  id: string;
  username: string;
  role: string;
  created_at: string;
  timeout_until: string | null;
  banned_at: string | null;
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

function canViewProfile(caller: SessionUser, userId: string): boolean {
  return caller.id === userId || caller.role === 'moderator';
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

export async function getProfile(
  env: Env,
  userId: string,
  caller: SessionUser,
): Promise<Response> {
  if (!canViewProfile(caller, userId)) {
    return error('forbidden', 403);
  }

  const user = await env.DB.prepare(
    `SELECT id, username, role, created_at, timeout_until, banned_at
     FROM users WHERE id = ?`,
  )
    .bind(userId)
    .first<UserRow>();

  if (!user) {
    return error('not_found', 404);
  }

  const [regionCount, translationCount, activity] = await Promise.all([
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
    env.DB.prepare(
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
      .all<ActivityRow>(),
  ]);

  const until = restrictionUntil(user);
  const profile: UserProfile = {
    id: user.id,
    username: user.username,
    role: parseRole(user.role),
    joinedAt: user.created_at,
    counts: {
      regions: regionCount?.count ?? 0,
      translations: translationCount?.count ?? 0,
    },
    restriction: until ? { until } : null,
    activity: activity.results.map(toActivity),
  };

  return json(profile);
}
