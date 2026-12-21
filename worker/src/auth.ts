import {
  hmacSha256Hex,
  randomDigits,
  randomId,
  randomToken,
  sha256Hex,
  timingSafeEqual,
} from './crypto';
import type { Env } from './env';
import { empty, error, json } from './http';
import type { MailSender } from './mail';

const CODE_TTL_MS = 10 * 60 * 1000;
const CODE_THROTTLE_MS = 60 * 1000;
const MAX_ATTEMPTS = 5;
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const SESSION_SLIDE_MS = 15 * 24 * 60 * 60 * 1000;

export type UserRole = 'user' | 'moderator';

export type AuthUser = {
  id: string;
  email: string;
  role: UserRole;
};

export type SessionUser = AuthUser & {
  created_at: string;
  timeout_until: string | null;
  banned_at: string | null;
};

type LoginCodeRow = {
  email: string;
  code_hash: string;
  expires_at: string;
  attempts: number;
  sent_at: string;
};

type SessionRow = {
  token_hash: string;
  user_id: string;
  expires_at: string;
};

function nowIso(now = Date.now()): string {
  return new Date(now).toISOString();
}

export function normalizeEmail(value: unknown): string | null {
  if (typeof value !== 'string') {
    return null;
  }

  const email = value.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return null;
  }
  return email;
}

async function readJson(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    return null;
  }
}

function bearerToken(request: Request): string | null {
  const header = request.headers.get('Authorization');
  if (!header) {
    return null;
  }
  const match = /^Bearer\s+(\S+)$/i.exec(header);
  return match?.[1] ?? null;
}

/** Resolve a session user. An invalid or missing token reads as signed out. */
export async function findUser(
  request: Request,
  env: Env,
): Promise<SessionUser | null> {
  const token = bearerToken(request);
  if (!token) {
    return null;
  }

  const tokenHash = await sha256Hex(token);
  const session = await env.DB.prepare(
    `SELECT token_hash, user_id, expires_at FROM sessions WHERE token_hash = ?`,
  )
    .bind(tokenHash)
    .first<SessionRow>();

  if (!session) {
    return null;
  }

  const expiresAt = Date.parse(session.expires_at);
  const now = Date.now();
  if (!Number.isFinite(expiresAt) || expiresAt <= now) {
    await env.DB.prepare(`DELETE FROM sessions WHERE token_hash = ?`)
      .bind(tokenHash)
      .run();
    return null;
  }

  if (expiresAt - now < SESSION_SLIDE_MS) {
    await env.DB.prepare(
      `UPDATE sessions SET expires_at = ? WHERE token_hash = ?`,
    )
      .bind(nowIso(now + SESSION_TTL_MS), tokenHash)
      .run();
  }

  const user = await env.DB.prepare(
    `SELECT id, email, created_at, role, timeout_until, banned_at
     FROM users WHERE id = ?`,
  )
    .bind(session.user_id)
    .first<SessionUser>();

  if (!user) {
    return null;
  }

  return {
    ...user,
    role: user.role === 'moderator' ? 'moderator' : 'user',
  };
}

export async function requireUser(
  request: Request,
  env: Env,
): Promise<SessionUser | Response> {
  const user = await findUser(request, env);
  if (!user) {
    return error('unauthorized', 401);
  }
  return user;
}

export async function requireModerator(
  request: Request,
  env: Env,
): Promise<SessionUser | Response> {
  const user = await requireUser(request, env);
  if (user instanceof Response) {
    return user;
  }
  if (user.role !== 'moderator') {
    return error('forbidden', 403);
  }
  return user;
}

export async function requestCode(
  request: Request,
  env: Env,
  mail: MailSender | null,
): Promise<Response> {
  if (!mail) {
    return error('mail_unavailable', 503);
  }

  const body = await readJson(request);
  const email = normalizeEmail(
    body && typeof body === 'object' && 'email' in body
      ? (body as { email: unknown }).email
      : null,
  );
  if (!email) {
    return error('invalid_email', 400);
  }

  const existing = await env.DB.prepare(
    `SELECT email, code_hash, expires_at, attempts, sent_at
     FROM login_codes WHERE email = ?`,
  )
    .bind(email)
    .first<LoginCodeRow>();

  const now = Date.now();
  if (existing) {
    const sentAt = Date.parse(existing.sent_at);
    if (Number.isFinite(sentAt) && now - sentAt < CODE_THROTTLE_MS) {
      return error('throttled', 429);
    }
  }

  const code = randomDigits(6);
  const codeHash = await hmacSha256Hex(env.AUTH_SECRET, `${email}:${code}`);
  await env.DB.prepare(
    `INSERT INTO login_codes (email, code_hash, expires_at, attempts, sent_at)
     VALUES (?, ?, ?, 0, ?)
     ON CONFLICT(email) DO UPDATE SET
       code_hash = excluded.code_hash,
       expires_at = excluded.expires_at,
       attempts = 0,
       sent_at = excluded.sent_at`,
  )
    .bind(email, codeHash, nowIso(now + CODE_TTL_MS), nowIso(now))
    .run();

  await mail.sendSignInCode(email, code);
  return empty();
}

export async function verifyCode(
  request: Request,
  env: Env,
): Promise<Response> {
  const body = await readJson(request);
  const record =
    body && typeof body === 'object' ? (body as Record<string, unknown>) : null;
  const email = normalizeEmail(record?.email);
  const code = typeof record?.code === 'string' ? record.code.trim() : '';
  if (!email || !/^[0-9]{6}$/.test(code)) {
    return error('invalid_code', 401);
  }

  const stored = await env.DB.prepare(
    `SELECT email, code_hash, expires_at, attempts, sent_at
     FROM login_codes WHERE email = ?`,
  )
    .bind(email)
    .first<LoginCodeRow>();

  if (!stored) {
    return error('invalid_code', 401);
  }

  const expiresAt = Date.parse(stored.expires_at);
  if (!Number.isFinite(expiresAt) || expiresAt <= Date.now()) {
    await env.DB.prepare(`DELETE FROM login_codes WHERE email = ?`)
      .bind(email)
      .run();
    return error('invalid_code', 401);
  }

  if (stored.attempts >= MAX_ATTEMPTS) {
    return error('invalid_code', 401);
  }

  const codeHash = await hmacSha256Hex(env.AUTH_SECRET, `${email}:${code}`);
  if (!timingSafeEqual(stored.code_hash, codeHash)) {
    const attempts = stored.attempts + 1;
    await env.DB.prepare(`UPDATE login_codes SET attempts = ? WHERE email = ?`)
      .bind(attempts, email)
      .run();
    return error('invalid_code', 401);
  }

  await env.DB.prepare(`DELETE FROM login_codes WHERE email = ?`)
    .bind(email)
    .run();

  const existingUser = await env.DB.prepare(
    `SELECT id, email, role FROM users WHERE email = ?`,
  )
    .bind(email)
    .first<{ id: string; email: string; role: string }>();

  const user: AuthUser = existingUser
    ? {
        id: existingUser.id,
        email: existingUser.email,
        role: existingUser.role === 'moderator' ? 'moderator' : 'user',
      }
    : {
        id: randomId(),
        email,
        role: 'user',
      };

  if (!existingUser) {
    await env.DB.prepare(
      `INSERT INTO users (id, email, created_at, role) VALUES (?, ?, ?, 'user')`,
    )
      .bind(user.id, user.email, nowIso())
      .run();
  }

  const token = randomToken();
  const tokenHash = await sha256Hex(token);
  const expiresAtIso = nowIso(Date.now() + SESSION_TTL_MS);
  await env.DB.prepare(
    `INSERT INTO sessions (token_hash, user_id, created_at, expires_at)
     VALUES (?, ?, ?, ?)`,
  )
    .bind(tokenHash, user.id, nowIso(), expiresAtIso)
    .run();

  return json({
    token,
    user,
    expiresAt: expiresAtIso,
  });
}

export async function getSession(
  request: Request,
  env: Env,
): Promise<Response> {
  const user = await requireUser(request, env);
  if (user instanceof Response) {
    return user;
  }
  return json({ id: user.id, email: user.email, role: user.role });
}

export async function signOut(request: Request, env: Env): Promise<Response> {
  const token = bearerToken(request);
  if (!token) {
    return error('unauthorized', 401);
  }

  const tokenHash = await sha256Hex(token);
  await env.DB.prepare(`DELETE FROM sessions WHERE token_hash = ?`)
    .bind(tokenHash)
    .run();
  return empty();
}
