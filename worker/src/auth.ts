import { normalizeUsername } from './credentials';
import { randomId, randomToken, sha256Hex } from './crypto';
import type { Env } from './env';
import { empty, error, json } from './http';
import { normalizePassword, verifyPassword, hashPassword } from './password';

const LOCK_WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILURES = 5;
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const SESSION_SLIDE_MS = 15 * 24 * 60 * 60 * 1000;

/**
 * Hash of a password that is not a real account. Sign-in checks this when the
 * username is missing or has no hash, so both cases take one PBKDF2.
 */
const DUMMY_PASSWORD_HASH =
  'pbkdf2-sha256$100000$3VclENNbLE4TbyVO6QvVPw==$D5HRDdBlhjUd0n7blgGFlsLzMm36c4318RYbVFLV8AU=';

export type UserRole = 'user' | 'moderator';

export type AuthUser = {
  id: string;
  username: string;
  email: string;
  role: UserRole;
};

export type SessionUser = Omit<AuthUser, 'username'> & {
  username: string | null;
  created_at: string;
  timeout_until: string | null;
  banned_at: string | null;
};

type FailureRow = {
  username: string;
  failures: number;
  locked_until: string | null;
  updated_at: string;
};

type SessionRow = {
  token_hash: string;
  user_id: string;
  expires_at: string;
};

type UserCredentialRow = {
  id: string;
  username: string | null;
  email: string;
  role: string;
  password_hash: string | null;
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
    const value: unknown = await request.json();
    return value;
  } catch {
    return null;
  }
}

function recordBody(body: unknown): Record<string, unknown> | null {
  return body && typeof body === 'object' && !Array.isArray(body)
    ? Object.fromEntries(Object.entries(body))
    : null;
}

function bearerToken(request: Request): string | null {
  const header = request.headers.get('Authorization');
  if (!header) {
    return null;
  }
  const match = /^Bearer\s+(\S+)$/i.exec(header);
  return match?.[1] ?? null;
}

function asRole(role: string): UserRole {
  return role === 'moderator' ? 'moderator' : 'user';
}

function lockStillActive(row: FailureRow, now: number): boolean {
  if (!row.locked_until) {
    return false;
  }
  const until = Date.parse(row.locked_until);
  return Number.isFinite(until) && until > now;
}

async function countAttempt(
  env: Env,
  username: string,
  now: number,
): Promise<FailureRow> {
  const stamped = nowIso(now);
  const windowStart = nowIso(now - LOCK_WINDOW_MS);
  const row = await env.DB.prepare(
    `INSERT INTO sign_in_failures (username, failures, locked_until, updated_at)
     VALUES (?, 1, NULL, ?)
     ON CONFLICT(username) DO UPDATE SET
       failures = CASE
         WHEN sign_in_failures.locked_until IS NOT NULL
           AND sign_in_failures.locked_until > ?
           THEN sign_in_failures.failures
         WHEN sign_in_failures.locked_until IS NOT NULL
           AND sign_in_failures.locked_until <= ?
           THEN 1
         WHEN sign_in_failures.updated_at < ?
           THEN 1
         ELSE sign_in_failures.failures + 1
       END,
       locked_until = CASE
         WHEN sign_in_failures.locked_until IS NOT NULL
           AND sign_in_failures.locked_until > ?
           THEN sign_in_failures.locked_until
         ELSE NULL
       END,
       updated_at = CASE
         WHEN sign_in_failures.locked_until IS NOT NULL
           AND sign_in_failures.locked_until > ?
           THEN sign_in_failures.updated_at
         ELSE ?
       END
     RETURNING username, failures, locked_until, updated_at`,
  )
    .bind(
      username,
      stamped,
      stamped,
      stamped,
      windowStart,
      stamped,
      stamped,
      stamped,
    )
    .first<FailureRow>();

  if (!row) {
    throw new Error('sign-in attempt was not recorded');
  }
  return row;
}

async function lockUsername(
  env: Env,
  username: string,
  now: number,
): Promise<string> {
  const until = nowIso(now + LOCK_WINDOW_MS);
  await env.DB.prepare(
    `UPDATE sign_in_failures SET locked_until = ? WHERE username = ?`,
  )
    .bind(until, username)
    .run();
  return until;
}

async function clearFailures(env: Env, username: string): Promise<void> {
  await env.DB.prepare(`DELETE FROM sign_in_failures WHERE username = ?`)
    .bind(username)
    .run();
}

function uniqueColumn(error: unknown): 'username' | 'email' | null {
  const message = error instanceof Error ? error.message : String(error);
  if (!message.includes('UNIQUE')) {
    return null;
  }
  if (message.includes('username')) {
    return 'username';
  }
  if (message.includes('email')) {
    return 'email';
  }
  return null;
}

async function createSession(env: Env, user: AuthUser): Promise<Response> {
  const token = randomToken();
  const tokenHash = await sha256Hex(token);
  const now = Date.now();
  const expiresAt = nowIso(now + SESSION_TTL_MS);
  await env.DB.prepare(
    `INSERT INTO sessions (token_hash, user_id, created_at, expires_at)
     VALUES (?, ?, ?, ?)`,
  )
    .bind(tokenHash, user.id, nowIso(now), expiresAt)
    .run();

  return json({
    token,
    user,
    expiresAt,
  });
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
    `SELECT id, username, email, created_at, role, timeout_until, banned_at
     FROM users WHERE id = ?`,
  )
    .bind(session.user_id)
    .first<SessionUser>();

  if (!user) {
    return null;
  }

  return {
    ...user,
    role: asRole(user.role),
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

export async function signUp(request: Request, env: Env): Promise<Response> {
  const body = recordBody(await readJson(request));
  const username = normalizeUsername(body?.username);
  if (!username) {
    return error('invalid_username', 400);
  }
  const email = normalizeEmail(body?.email);
  if (!email) {
    return error('invalid_email', 400);
  }
  const password = normalizePassword(body?.password);
  if (!password) {
    return error('invalid_password', 400);
  }

  const takenUsername = await env.DB.prepare(
    `SELECT id FROM users WHERE username = ?`,
  )
    .bind(username)
    .first<{ id: string }>();
  if (takenUsername) {
    return error('username_taken', 409);
  }

  const takenEmail = await env.DB.prepare(
    `SELECT id FROM users WHERE email = ?`,
  )
    .bind(email)
    .first<{ id: string }>();
  if (takenEmail) {
    return error('email_taken', 409);
  }

  const user: AuthUser = {
    id: randomId(),
    username,
    email,
    role: 'user',
  };
  const passwordHash = await hashPassword(password);

  try {
    await env.DB.prepare(
      `INSERT INTO users (id, username, email, password_hash, created_at, role)
       VALUES (?, ?, ?, ?, ?, 'user')`,
    )
      .bind(user.id, user.username, user.email, passwordHash, nowIso())
      .run();
  } catch (caught) {
    const column = uniqueColumn(caught);
    if (column === 'username') {
      return error('username_taken', 409);
    }
    if (column === 'email') {
      return error('email_taken', 409);
    }
    throw caught;
  }

  return createSession(env, user);
}

export async function signIn(request: Request, env: Env): Promise<Response> {
  const body = recordBody(await readJson(request));
  const username = normalizeUsername(body?.username);
  const password = normalizePassword(body?.password);
  if (!username || !password) {
    return error('invalid_credentials', 401);
  }

  const now = Date.now();
  const attempt = await countAttempt(env, username, now);
  if (lockStillActive(attempt, now) || attempt.failures > MAX_FAILURES) {
    const until = lockStillActive(attempt, now)
      ? attempt.locked_until
      : await lockUsername(env, username, now);
    return json({ error: 'locked', until }, 429);
  }

  const account = await env.DB.prepare(
    `SELECT id, username, email, role, password_hash
     FROM users WHERE username = ?`,
  )
    .bind(username)
    .first<UserCredentialRow>();

  const passwordHash = account?.password_hash ?? DUMMY_PASSWORD_HASH;
  const matches = await verifyPassword(password, passwordHash);
  if (!account?.username || !account.password_hash || !matches) {
    if (attempt.failures >= MAX_FAILURES) {
      await lockUsername(env, username, now);
    }
    return error('invalid_credentials', 401);
  }

  await clearFailures(env, username);
  return createSession(env, {
    id: account.id,
    username: account.username,
    email: account.email,
    role: asRole(account.role),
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
  return json({
    id: user.id,
    username: user.username,
    email: user.email,
    role: user.role,
  });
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
