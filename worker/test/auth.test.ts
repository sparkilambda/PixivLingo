import { env } from 'cloudflare:workers';
import { beforeEach, describe, expect, it } from 'vitest';
import { handleRequest } from '../src/index';
import type { Env } from '../src/env';
import type { MailSender } from '../src/mail';
import worker from '../src/index';

const workerEnv = env as Env;

type SentMail = { email: string; code: string };

function capturingSender(sent: SentMail[]): MailSender {
  return {
    async sendSignInCode(email, code) {
      sent.push({ email, code });
    },
  };
}

async function request(
  path: string,
  init: RequestInit | undefined,
  mail: MailSender | null,
  envOverride: Env = workerEnv,
): Promise<Response> {
  return handleRequest(
    new Request(`https://example.com${path}`, init),
    envOverride,
    mail,
  );
}

async function postJson(
  path: string,
  body: unknown,
  mail: MailSender | null,
  headers?: HeadersInit,
  envOverride?: Env,
): Promise<Response> {
  return request(
    path,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...headers },
      body: JSON.stringify(body),
    },
    mail,
    envOverride,
  );
}

describe('auth API', () => {
  const sent: SentMail[] = [];
  const mail = capturingSender(sent);

  beforeEach(async () => {
    sent.length = 0;
    await workerEnv.DB.batch([
      workerEnv.DB.prepare('DELETE FROM votes'),
      workerEnv.DB.prepare('DELETE FROM moderation_actions'),
      workerEnv.DB.prepare('DELETE FROM sessions'),
      workerEnv.DB.prepare('DELETE FROM login_codes'),
      workerEnv.DB.prepare('DELETE FROM users'),
    ]);
  });

  it('signs in with an emailed code and returns a session', async () => {
    const requested = await postJson(
      '/v1/auth/code',
      { email: 'Reader@Example.com' },
      mail,
    );
    expect(requested.status).toBe(204);
    expect(sent).toEqual([
      {
        email: 'reader@example.com',
        code: expect.stringMatching(/^[0-9]{6}$/),
      },
    ]);

    const verified = await postJson(
      '/v1/auth/verify',
      { email: 'reader@example.com', code: sent[0]?.code },
      mail,
    );
    expect(verified.status).toBe(200);
    const session = (await verified.json()) as {
      token: string;
      user: { id: string; email: string; role: string };
      expiresAt: string;
    };
    expect(session.user.email).toBe('reader@example.com');
    expect(session.user.role).toBe('user');
    expect(session.token.length).toBeGreaterThan(16);

    const current = await request(
      '/v1/auth/session',
      { headers: { Authorization: `Bearer ${session.token}` } },
      mail,
    );
    expect(current.status).toBe(200);
    expect(await current.json()).toEqual(session.user);
  });

  it('rejects a wrong code', async () => {
    await postJson('/v1/auth/code', { email: 'reader@example.com' }, mail);

    const verified = await postJson(
      '/v1/auth/verify',
      { email: 'reader@example.com', code: '000000' },
      mail,
    );

    expect(verified.status).toBe(401);
    expect(await verified.json()).toEqual({ error: 'invalid_code' });
  });

  it('locks out after five wrong attempts', async () => {
    await postJson('/v1/auth/code', { email: 'reader@example.com' }, mail);
    const code = sent[0]?.code ?? '';

    for (let attempt = 0; attempt < 5; attempt += 1) {
      const verified = await postJson(
        '/v1/auth/verify',
        { email: 'reader@example.com', code: '000000' },
        mail,
      );
      expect(verified.status).toBe(401);
    }

    const locked = await postJson(
      '/v1/auth/verify',
      { email: 'reader@example.com', code },
      mail,
    );
    expect(locked.status).toBe(401);
  });

  it('rejects an expired code', async () => {
    await postJson('/v1/auth/code', { email: 'reader@example.com' }, mail);
    await workerEnv.DB.prepare(
      `UPDATE login_codes SET expires_at = ? WHERE email = ?`,
    )
      .bind('2020-01-01T00:00:00.000Z', 'reader@example.com')
      .run();

    const verified = await postJson(
      '/v1/auth/verify',
      { email: 'reader@example.com', code: sent[0]?.code },
      mail,
    );
    expect(verified.status).toBe(401);
  });

  it('throttles a second code request within a minute', async () => {
    const first = await postJson(
      '/v1/auth/code',
      { email: 'reader@example.com' },
      mail,
    );
    const second = await postJson(
      '/v1/auth/code',
      { email: 'reader@example.com' },
      mail,
    );

    expect(first.status).toBe(204);
    expect(second.status).toBe(429);
    expect(await second.json()).toEqual({ error: 'throttled' });
  });

  it('invalidates the token on sign-out', async () => {
    await postJson('/v1/auth/code', { email: 'reader@example.com' }, mail);
    const verified = await postJson(
      '/v1/auth/verify',
      { email: 'reader@example.com', code: sent[0]?.code },
      mail,
    );
    const session = (await verified.json()) as { token: string };

    const signedOut = await request(
      '/v1/auth/sign-out',
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${session.token}` },
      },
      mail,
    );
    expect(signedOut.status).toBe(204);

    const current = await request(
      '/v1/auth/session',
      { headers: { Authorization: `Bearer ${session.token}` } },
      mail,
    );
    expect(current.status).toBe(401);
  });

  it('returns 503 when no mail sender is configured', async () => {
    const response = await postJson(
      '/v1/auth/code',
      { email: 'reader@example.com' },
      null,
      undefined,
      { ...workerEnv, MAIL_SENDER: 'none' },
    );

    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ error: 'mail_unavailable' });
  });

  it('returns the moderator role on the session after promotion', async () => {
    await postJson('/v1/auth/code', { email: 'mod@example.com' }, mail);
    const verified = await postJson(
      '/v1/auth/verify',
      { email: 'mod@example.com', code: sent[0]?.code },
      mail,
    );
    const session = (await verified.json()) as {
      token: string;
      user: { id: string; email: string; role: string };
    };
    expect(session.user.role).toBe('user');

    await workerEnv.DB.prepare(
      `UPDATE users SET role = 'moderator' WHERE id = ?`,
    )
      .bind(session.user.id)
      .run();

    const current = await request(
      '/v1/auth/session',
      { headers: { Authorization: `Bearer ${session.token}` } },
      mail,
    );
    expect(current.status).toBe(200);
    expect(await current.json()).toEqual({
      id: session.user.id,
      email: 'mod@example.com',
      role: 'moderator',
    });
  });

  it('returns 401 for a session request without a token', async () => {
    const response = await worker.fetch(
      new Request('https://example.com/v1/auth/session'),
      workerEnv,
    );

    expect(response.status).toBe(401);
  });

  it('returns 405 for a write on an unknown route', async () => {
    const unknown = await worker.fetch(
      new Request('https://example.com/v1/votes', { method: 'POST' }),
      workerEnv,
    );
    const regions = await worker.fetch(
      new Request('https://example.com/v1/illusts/333/regions', {
        method: 'PUT',
      }),
      workerEnv,
    );

    expect(unknown.status).toBe(404);
    expect(regions.status).toBe(405);
  });
});
