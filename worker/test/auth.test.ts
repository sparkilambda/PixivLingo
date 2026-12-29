import { beforeEach, describe, expect, it } from 'vitest';
import { sha256Hex } from '../src/crypto';
import { handleRequest } from '../src/index';
import worker from '../src/index';
import { getWorkerEnv, readJson, readRecord, readString } from './helpers';

const workerEnv = getWorkerEnv();

const PASSWORD = 'correct horse';

function readSession(value: unknown): {
  token: string;
  user: Record<string, unknown>;
  expiresAt: string;
} {
  const session = readRecord(value);
  return {
    token: readString(session.token),
    user: readRecord(session.user),
    expiresAt: readString(session.expiresAt),
  };
}

async function request(path: string, init?: RequestInit): Promise<Response> {
  return handleRequest(
    new Request(`https://example.com${path}`, init),
    workerEnv,
  );
}

async function postJson(
  path: string,
  body: unknown,
  headers?: HeadersInit,
): Promise<Response> {
  return request(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(body),
  });
}

async function signUp(
  username = 'Reader',
  email = 'Reader@Example.com',
  password = PASSWORD,
): Promise<Response> {
  return postJson('/v1/auth/sign-up', { username, email, password });
}

describe('auth API', () => {
  beforeEach(async () => {
    await workerEnv.DB.batch([
      workerEnv.DB.prepare('DELETE FROM achievement_unlocks'),
      workerEnv.DB.prepare('DELETE FROM follows'),
      workerEnv.DB.prepare('DELETE FROM request_writes'),
      workerEnv.DB.prepare('DELETE FROM translation_requests'),
      workerEnv.DB.prepare('DELETE FROM display_name_changes'),
      workerEnv.DB.prepare('DELETE FROM vote_writes'),
      workerEnv.DB.prepare('DELETE FROM votes'),
      workerEnv.DB.prepare('DELETE FROM moderation_actions'),
      workerEnv.DB.prepare('DELETE FROM reports'),
      workerEnv.DB.prepare('DELETE FROM sessions'),
      workerEnv.DB.prepare('DELETE FROM sign_in_failures'),
      workerEnv.DB.prepare('DELETE FROM users'),
    ]);
  });

  it('signs up, returns a session, and signs out', async () => {
    const created = await signUp();
    expect(created.status).toBe(200);
    const session = readSession(await readJson(created));
    expect(session.user.username).toBe('reader');
    expect(session.user.email).toBe('reader@example.com');
    expect(session.user.role).toBe('user');
    expect(session.token.length).toBeGreaterThan(16);

    const current = await request('/v1/auth/session', {
      headers: { Authorization: `Bearer ${session.token}` },
    });
    expect(current.status).toBe(200);
    expect(await readJson(current)).toEqual({
      ...session.user,
      expiresAt: session.expiresAt,
    });

    const signedOut = await request('/v1/auth/sign-out', {
      method: 'POST',
      headers: { Authorization: `Bearer ${session.token}` },
    });
    expect(signedOut.status).toBe(204);

    const after = await request('/v1/auth/session', {
      headers: { Authorization: `Bearer ${session.token}` },
    });
    expect(after.status).toBe(401);
  });

  it('signs in with the username in any case', async () => {
    expect((await signUp()).status).toBe(200);

    const signedIn = await postJson('/v1/auth/sign-in', {
      username: 'READER',
      password: PASSWORD,
    });
    expect(signedIn.status).toBe(200);
    const session = readSession(await readJson(signedIn));
    expect(session.user.username).toBe('reader');
  });

  it('rejects a username that matches another user display name', async () => {
    expect((await signUp()).status).toBe(200);
    await workerEnv.DB.prepare(
      `UPDATE users SET display_name = 'TakenName', display_name_key = 'takenname' WHERE username = 'reader'`,
    ).run();

    const duplicate = await signUp('TakenName', 'other@example.com');
    expect(duplicate.status).toBe(409);
    expect(await readJson(duplicate)).toEqual({ error: 'username_taken' });
  });

  it('rejects a duplicate username regardless of case', async () => {
    expect((await signUp()).status).toBe(200);

    const duplicate = await signUp('reader', 'other@example.com');
    expect(duplicate.status).toBe(409);
    expect(await readJson(duplicate)).toEqual({ error: 'username_taken' });
  });

  it('rejects a duplicate email', async () => {
    expect((await signUp()).status).toBe(200);

    const duplicate = await signUp('other_name', 'reader@example.com');
    expect(duplicate.status).toBe(409);
    expect(await readJson(duplicate)).toEqual({ error: 'email_taken' });
  });

  it('rejects an invalid username, email, and password', async () => {
    const username = await signUp('no');
    const email = await signUp('reader', 'not-an-email');
    const password = await signUp('reader', 'reader@example.com', 'short');

    expect(username.status).toBe(400);
    expect(await readJson(username)).toEqual({ error: 'invalid_username' });
    expect(email.status).toBe(400);
    expect(await readJson(email)).toEqual({ error: 'invalid_email' });
    expect(password.status).toBe(400);
    expect(await readJson(password)).toEqual({ error: 'invalid_password' });
  });

  it('returns invalid_credentials for a wrong password and an unknown username', async () => {
    expect((await signUp()).status).toBe(200);

    const wrong = await postJson('/v1/auth/sign-in', {
      username: 'reader',
      password: 'wrong horse!!',
    });
    const missing = await postJson('/v1/auth/sign-in', {
      username: 'nobody',
      password: PASSWORD,
    });

    expect(wrong.status).toBe(401);
    expect(await readJson(wrong)).toEqual({ error: 'invalid_credentials' });
    expect(missing.status).toBe(401);
    expect(await readJson(missing)).toEqual({ error: 'invalid_credentials' });
  });

  it('locks the username after five failures and allows sign-in after the lock expires', async () => {
    expect((await signUp()).status).toBe(200);

    for (let attempt = 0; attempt < 5; attempt += 1) {
      const failed = await postJson('/v1/auth/sign-in', {
        username: 'reader',
        password: 'wrong horse!!',
      });
      expect(failed.status).toBe(401);
    }

    const locked = await postJson('/v1/auth/sign-in', {
      username: 'reader',
      password: PASSWORD,
    });
    expect(locked.status).toBe(429);
    const body = readRecord(await readJson(locked));
    expect(body.error).toBe('locked');
    expect(Date.parse(readString(body.until))).toBeGreaterThan(Date.now());

    await workerEnv.DB.prepare(
      `UPDATE sign_in_failures SET locked_until = ? WHERE username = ?`,
    )
      .bind('2020-01-01T00:00:00.000Z', 'reader')
      .run();

    const signedIn = await postJson('/v1/auth/sign-in', {
      username: 'reader',
      password: PASSWORD,
    });
    expect(signedIn.status).toBe(200);
  });

  it('stops counting failures older than 15 minutes', async () => {
    expect((await signUp()).status).toBe(200);
    await workerEnv.DB.prepare(
      `INSERT INTO sign_in_failures (username, failures, locked_until, updated_at)
       VALUES ('reader', 4, NULL, ?)`,
    )
      .bind('2020-01-01T00:00:00.000Z')
      .run();

    const failed = await postJson('/v1/auth/sign-in', {
      username: 'reader',
      password: 'wrong horse!!',
    });
    expect(failed.status).toBe(401);

    const row = await workerEnv.DB.prepare(
      `SELECT failures, locked_until FROM sign_in_failures WHERE username = ?`,
    )
      .bind('reader')
      .first<{ failures: number; locked_until: string | null }>();
    expect(row).toEqual({ failures: 1, locked_until: null });
  });

  it('locks the username when failed sign-ins arrive together', async () => {
    expect((await signUp()).status).toBe(200);

    const attempts = await Promise.all(
      Array.from({ length: 8 }, () =>
        postJson('/v1/auth/sign-in', {
          username: 'reader',
          password: 'wrong horse!!',
        }),
      ),
    );
    expect(
      attempts.every(
        (response) => response.status === 401 || response.status === 429,
      ),
    ).toBe(true);

    const locked = await postJson('/v1/auth/sign-in', {
      username: 'reader',
      password: PASSWORD,
    });
    expect(locked.status).toBe(429);
    expect(readRecord(await readJson(locked)).error).toBe('locked');
  });

  it('rejects an account row without a username and password hash', async () => {
    await expect(
      workerEnv.DB.prepare(
        `INSERT INTO users (id, email, created_at)
         VALUES ('bare', 'bare@example.com', '2026-12-21T00:00:00.000Z')`,
      ).run(),
    ).rejects.toThrow(/NOT NULL/);
  });

  it('returns the moderator role on the session after promotion', async () => {
    const created = await signUp('mod', 'mod@example.com');
    const session = readSession(await readJson(created));
    expect(session.user.role).toBe('user');

    await workerEnv.DB.prepare(
      `UPDATE users SET role = 'moderator' WHERE id = ?`,
    )
      .bind(session.user.id)
      .run();

    const current = await request('/v1/auth/session', {
      headers: { Authorization: `Bearer ${session.token}` },
    });
    expect(current.status).toBe(200);
    expect(await readJson(current)).toEqual({
      id: session.user.id,
      username: 'mod',
      email: 'mod@example.com',
      role: 'moderator',
      expiresAt: session.expiresAt,
    });
  });

  it('rejects an expired session and deletes the row', async () => {
    const created = await signUp();
    const session = readSession(await readJson(created));
    const tokenHash = await sha256Hex(session.token);
    await workerEnv.DB.prepare(
      `UPDATE sessions SET expires_at = ? WHERE token_hash = ?`,
    )
      .bind('2020-01-01T00:00:00.000Z', tokenHash)
      .run();

    const current = await request('/v1/auth/session', {
      headers: { Authorization: `Bearer ${session.token}` },
    });
    expect(current.status).toBe(401);
    expect(await readJson(current)).toEqual({ error: 'unauthorized' });

    const row = await workerEnv.DB.prepare(
      `SELECT token_hash FROM sessions WHERE token_hash = ?`,
    )
      .bind(tokenHash)
      .first<{ token_hash: string }>();
    expect(row).toBeNull();
  });

  it('extends a session with fewer than 15 days left', async () => {
    const created = await signUp();
    const session = readSession(await readJson(created));
    const tokenHash = await sha256Hex(session.token);
    const soon = new Date(Date.now() + 10 * 24 * 60 * 60 * 1000).toISOString();
    await workerEnv.DB.prepare(
      `UPDATE sessions SET expires_at = ? WHERE token_hash = ?`,
    )
      .bind(soon, tokenHash)
      .run();

    const before = Date.now();
    const current = await request('/v1/auth/session', {
      headers: { Authorization: `Bearer ${session.token}` },
    });
    const body = readRecord(await readJson(current));
    const expiresAt = Date.parse(readString(body.expiresAt));
    const stored = await workerEnv.DB.prepare(
      `SELECT expires_at FROM sessions WHERE token_hash = ?`,
    )
      .bind(tokenHash)
      .first<{ expires_at: string }>();

    expect(current.status).toBe(200);
    expect(expiresAt).toBeGreaterThan(Date.parse(soon));
    expect(expiresAt).toBeGreaterThanOrEqual(before + 29 * 24 * 60 * 60 * 1000);
    expect(stored?.expires_at).toBe(body.expiresAt);
  });

  it('returns 401 for a session request without a token', async () => {
    const response = await worker.fetch(
      new Request('https://example.com/v1/auth/session'),
      workerEnv,
    );

    expect(response.status).toBe(401);
  });

  it('returns 404 for the removed code route and 405 for the wrong method', async () => {
    const code = await worker.fetch(
      new Request('https://example.com/v1/auth/code', { method: 'POST' }),
      workerEnv,
    );
    const signInGet = await worker.fetch(
      new Request('https://example.com/v1/auth/sign-in'),
      workerEnv,
    );

    expect(code.status).toBe(404);
    expect(signInGet.status).toBe(405);
  });
});
