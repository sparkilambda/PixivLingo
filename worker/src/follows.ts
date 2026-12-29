import type { SessionUser } from './auth';
import type { Env } from './env';
import { error, json, nowIso } from './http';
import { restrictedResponse, restrictionUntil } from './moderation';
import { loadUser, parseVisibility, viewerLevel } from './profile';

export const FOLLOW_LIMIT = 1000;

type CountRow = {
  count: number;
};

export async function followCounts(
  env: Env,
  userId: string,
): Promise<{ followers: number; following: number }> {
  const [followers, following] = await Promise.all([
    env.DB.prepare(
      `SELECT COUNT(*) AS count FROM follows WHERE followee_id = ?`,
    )
      .bind(userId)
      .first<CountRow>(),
    env.DB.prepare(
      `SELECT COUNT(*) AS count FROM follows WHERE follower_id = ?`,
    )
      .bind(userId)
      .first<CountRow>(),
  ]);
  return {
    followers: followers?.count ?? 0,
    following: following?.count ?? 0,
  };
}

export async function isFollowing(
  env: Env,
  followerId: string,
  followeeId: string,
): Promise<boolean> {
  const row = await env.DB.prepare(
    `SELECT 1 AS n FROM follows WHERE follower_id = ? AND followee_id = ?`,
  )
    .bind(followerId, followeeId)
    .first<{ n: number }>();
  return row !== null;
}

async function followState(env: Env, followeeId: string): Promise<Response> {
  const counts = await followCounts(env, followeeId);
  return json({ following: counts.following, followers: counts.followers });
}

export async function putFollow(
  env: Env,
  followeeId: string,
  caller: SessionUser,
): Promise<Response> {
  if (caller.id === followeeId) {
    return error('invalid', 400);
  }

  const target = await loadUser(env, followeeId);
  if (!target) {
    return error('not_found', 404);
  }

  const visibility = parseVisibility(target.profile_visibility);
  if (viewerLevel(caller, target.id, visibility) === 'private') {
    return error('profile_private', 403);
  }

  const until = restrictionUntil(caller);
  if (until) {
    return restrictedResponse(until);
  }

  if (await isFollowing(env, caller.id, followeeId)) {
    return followState(env, followeeId);
  }

  const following = await env.DB.prepare(
    `SELECT COUNT(*) AS count FROM follows WHERE follower_id = ?`,
  )
    .bind(caller.id)
    .first<CountRow>();
  if ((following?.count ?? 0) >= FOLLOW_LIMIT) {
    return error('too_many_follows', 400);
  }

  await env.DB.prepare(
    `INSERT OR IGNORE INTO follows (follower_id, followee_id, created_at)
     VALUES (?, ?, ?)`,
  )
    .bind(caller.id, followeeId, nowIso())
    .run();

  return followState(env, followeeId);
}

export async function deleteFollow(
  env: Env,
  followeeId: string,
  caller: SessionUser,
): Promise<Response> {
  if (caller.id === followeeId) {
    return error('invalid', 400);
  }

  const target = await loadUser(env, followeeId);
  if (!target) {
    return error('not_found', 404);
  }

  await env.DB.prepare(
    `DELETE FROM follows WHERE follower_id = ? AND followee_id = ?`,
  )
    .bind(caller.id, followeeId)
    .run();

  return followState(env, followeeId);
}
