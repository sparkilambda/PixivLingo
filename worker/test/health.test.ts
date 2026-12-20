import { env } from 'cloudflare:workers';
import { describe, expect, it } from 'vitest';
import type { Env } from '../src/env';
import worker from '../src/index';

const workerEnv = env as Env;

describe('worker health', () => {
  it('answers GET /health', async () => {
    const response = await worker.fetch(
      new Request('https://example.com/health'),
      workerEnv,
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true });
  });

  it('returns 404 for an unknown path', async () => {
    const response = await worker.fetch(
      new Request('https://example.com/missing'),
      workerEnv,
    );

    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: 'not_found' });
  });

  it('returns 405 for POST /health', async () => {
    const response = await worker.fetch(
      new Request('https://example.com/health', { method: 'POST' }),
      workerEnv,
    );

    expect(response.status).toBe(405);
  });
});
