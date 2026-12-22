import {
  displayNameKey,
  parseDisplayNameInput,
} from '../../src/lib/display-name';
import { isRecord } from '../../src/lib/guards';
import type { SessionUser } from './auth';
import type { Env } from './env';
import { error, json, nowIso, readJsonBody } from './http';
import { restrictedResponse, restrictionUntil } from './moderation';

/** Maximum display-name changes (set or clear) per user per rolling hour. */
export const DISPLAY_NAME_RATE_LIMIT = 5;
const DISPLAY_NAME_RATE_WINDOW_MS = 60 * 60 * 1000;

type NameRow = {
  display_name: string | null;
};

function uniqueDisplayName(caught: unknown): boolean {
  const message = caught instanceof Error ? caught.message : String(caught);
  return message.includes('UNIQUE') && message.includes('display_name');
}

async function recentChanges(
  env: Env,
  userId: string,
  now: number,
): Promise<number> {
  const since = nowIso(now - DISPLAY_NAME_RATE_WINDOW_MS);
  const row = await env.DB.prepare(
    `SELECT COUNT(*) AS n FROM display_name_changes
     WHERE user_id = ? AND at >= ?`,
  )
    .bind(userId, since)
    .first<{ n: number }>();
  return row?.n ?? 0;
}

async function currentName(env: Env, userId: string): Promise<NameRow | null> {
  return env.DB.prepare(`SELECT display_name FROM users WHERE id = ?`)
    .bind(userId)
    .first<NameRow>();
}

export async function putDisplayName(
  request: Request,
  env: Env,
  userId: string,
  caller: SessionUser,
): Promise<Response> {
  if (caller.id !== userId) {
    return error('forbidden', 403);
  }

  const until = restrictionUntil(caller);
  if (until) {
    return restrictedResponse(until);
  }

  const body = await readJsonBody(request);
  if (!isRecord(body) || !('displayName' in body)) {
    return error('invalid', 400);
  }

  const parsed = parseDisplayNameInput(body.displayName);
  if (!parsed.ok) {
    return error('invalid', 400);
  }

  const current = await currentName(env, userId);
  if (!current) {
    return error('not_found', 404);
  }
  if (current.display_name === parsed.name) {
    return json({ displayName: current.display_name });
  }

  const now = Date.now();
  if ((await recentChanges(env, userId, now)) >= DISPLAY_NAME_RATE_LIMIT) {
    return error('rate_limited', 429);
  }

  if (parsed.name) {
    const key = displayNameKey(parsed.name);
    const clash = await env.DB.prepare(
      `SELECT id FROM users
       WHERE id != ? AND (username = ? OR display_name_key = ?)`,
    )
      .bind(userId, key, key)
      .first<{ id: string }>();
    if (clash) {
      return error('display_name_taken', 409);
    }
  }

  const stamped = nowIso(now);
  const key = parsed.name ? displayNameKey(parsed.name) : null;
  try {
    await env.DB.batch([
      env.DB.prepare(
        `UPDATE users SET display_name = ?, display_name_key = ? WHERE id = ?`,
      ).bind(parsed.name, key, userId),
      env.DB.prepare(
        `INSERT INTO display_name_changes (user_id, at) VALUES (?, ?)`,
      ).bind(userId, stamped),
    ]);
  } catch (caught) {
    if (uniqueDisplayName(caught)) {
      return error('display_name_taken', 409);
    }
    throw caught;
  }

  return json({ displayName: parsed.name });
}
