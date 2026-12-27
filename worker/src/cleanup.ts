import { LOCK_WINDOW_MS } from './auth';
import type { Env } from './env';
import { nowIso } from './http';

const DISPLAY_NAME_CHANGE_WINDOW_MS = 60 * 60 * 1000;

const PROFILE_CHANGE_WINDOW_MS = 60 * 60 * 1000;

const REQUEST_WRITE_WINDOW_MS = 60 * 60 * 1000;

/** Delete expired sessions, stale sign-in failures, and old write timestamps. */
export async function cleanupExpired(
  env: Env,
  now = Date.now(),
): Promise<void> {
  const stamped = nowIso(now);
  const staleBefore = nowIso(now - LOCK_WINDOW_MS);
  const changesBefore = nowIso(now - DISPLAY_NAME_CHANGE_WINDOW_MS);
  const profileChangesBefore = nowIso(now - PROFILE_CHANGE_WINDOW_MS);
  const requestWritesBefore = nowIso(now - REQUEST_WRITE_WINDOW_MS);
  await env.DB.batch([
    env.DB.prepare(`DELETE FROM sessions WHERE expires_at <= ?`).bind(stamped),
    env.DB.prepare(
      `DELETE FROM sign_in_failures
       WHERE updated_at < ?
         AND (locked_until IS NULL OR locked_until <= ?)`,
    ).bind(staleBefore, stamped),
    env.DB.prepare(`DELETE FROM display_name_changes WHERE at < ?`).bind(
      changesBefore,
    ),
    env.DB.prepare(`DELETE FROM profile_changes WHERE at < ?`).bind(
      profileChangesBefore,
    ),
    env.DB.prepare(`DELETE FROM request_writes WHERE at < ?`).bind(
      requestWritesBefore,
    ),
  ]);
}
