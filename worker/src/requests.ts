import { isRecord } from '../../src/lib/guards';
import { isLanguageCode, type LanguageCode } from '../../src/lib/languages';
import {
  REQUEST_RATE_LIMIT,
  type TranslationRequests,
} from '../../src/lib/types';
import type { SessionUser } from './auth';
import type { Env } from './env';
import { error, json, nowIso, readJsonBody } from './http';
import { parseOptionalPost, upsertPostStatement } from './posts';

const REQUEST_RATE_WINDOW_MS = 60 * 60 * 1000;

type CountRow = {
  language: string;
  n: number;
};

async function recentRequestWrites(
  env: Env,
  userId: string,
  now: number,
): Promise<number> {
  const since = nowIso(now - REQUEST_RATE_WINDOW_MS);
  const row = await env.DB.prepare(
    `SELECT COUNT(*) AS n FROM request_writes WHERE user_id = ? AND at >= ?`,
  )
    .bind(userId, since)
    .first<{ n: number }>();
  return row?.n ?? 0;
}

function requestWriteStatement(
  env: Env,
  userId: string,
  at: string,
): D1PreparedStatement {
  return env.DB.prepare(
    `INSERT INTO request_writes (user_id, at) VALUES (?, ?)`,
  ).bind(userId, at);
}

export async function loadRequests(
  env: Env,
  illustId: string,
  user: SessionUser | null,
): Promise<TranslationRequests> {
  const rows = await env.DB.prepare(
    `SELECT language, COUNT(*) AS n
     FROM translation_requests
     WHERE illust_id = ?
     GROUP BY language`,
  )
    .bind(illustId)
    .all<CountRow>();

  const counts: Partial<Record<LanguageCode, number>> = {};
  for (const row of rows.results) {
    if (!isLanguageCode(row.language) || row.n <= 0) {
      continue;
    }
    counts[row.language] = row.n;
  }

  let mine: LanguageCode | null = null;
  if (user) {
    const own = await env.DB.prepare(
      `SELECT language FROM translation_requests
       WHERE illust_id = ? AND user_id = ?`,
    )
      .bind(illustId, user.id)
      .first<{ language: string }>();
    if (own && isLanguageCode(own.language)) {
      mine = own.language;
    }
  }

  return { counts, mine };
}

export async function getRequests(
  env: Env,
  illustId: string,
  user: SessionUser | null,
): Promise<Response> {
  return json(await loadRequests(env, illustId, user));
}

export async function putRequest(
  request: Request,
  env: Env,
  illustId: string,
  user: SessionUser,
): Promise<Response> {
  const body = await readJsonBody(request);
  const language = isRecord(body) ? body.language : null;
  if (!isLanguageCode(language)) {
    return error('invalid_language', 400);
  }
  const post = parseOptionalPost(isRecord(body) ? body.post : undefined);
  if (post === null) {
    return error('invalid_post', 400);
  }

  const now = Date.now();
  if ((await recentRequestWrites(env, user.id, now)) >= REQUEST_RATE_LIMIT) {
    return error('rate_limited', 429);
  }

  const stamped = nowIso(now);
  const statements: D1PreparedStatement[] = [
    env.DB.prepare(
      `INSERT INTO translation_requests
        (illust_id, user_id, language, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(illust_id, user_id) DO UPDATE SET
         language = excluded.language,
         updated_at = excluded.updated_at`,
    ).bind(illustId, user.id, language, stamped, stamped),
    requestWriteStatement(env, user.id, stamped),
  ];
  if (post) {
    statements.push(upsertPostStatement(env, illustId, post, stamped));
  }
  await env.DB.batch(statements);

  return json(await loadRequests(env, illustId, user));
}

export async function clearRequest(
  env: Env,
  illustId: string,
  user: SessionUser,
): Promise<Response> {
  const now = Date.now();
  if ((await recentRequestWrites(env, user.id, now)) >= REQUEST_RATE_LIMIT) {
    return error('rate_limited', 429);
  }

  const stamped = nowIso(now);
  await env.DB.batch([
    env.DB.prepare(
      `DELETE FROM translation_requests WHERE illust_id = ? AND user_id = ?`,
    ).bind(illustId, user.id),
    requestWriteStatement(env, user.id, stamped),
  ]);

  return json(await loadRequests(env, illustId, user));
}
