import { describe, expect, it } from 'vitest';
import worker from '../src/index';
import { getWorkerEnv, readJson } from './helpers';

const workerEnv = getWorkerEnv();

describe('worker health', () => {
  it('answers GET /health', async () => {
    const response = await worker.fetch(
      new Request('https://example.com/health'),
      workerEnv,
    );

    expect(response.status).toBe(200);
    expect(await readJson(response)).toEqual({ ok: true });
  });

  it('returns 404 for an unknown path', async () => {
    const response = await worker.fetch(
      new Request('https://example.com/missing'),
      workerEnv,
    );

    expect(response.status).toBe(404);
    expect(await readJson(response)).toEqual({ error: 'not_found' });
  });

  it('returns 405 for POST /health', async () => {
    const response = await worker.fetch(
      new Request('https://example.com/health', { method: 'POST' }),
      workerEnv,
    );

    expect(response.status).toBe(405);
  });

  it('answers a CORS preflight', async () => {
    const response = await worker.fetch(
      new Request('https://example.com/v1/auth/sign-in', {
        method: 'OPTIONS',
        headers: {
          Origin: 'moz-extension://example',
          'Access-Control-Request-Method': 'POST',
        },
      }),
      workerEnv,
    );

    expect(response.status).toBe(204);
    expect(response.headers.get('Access-Control-Allow-Origin')).toBe('*');
    expect(response.headers.get('Access-Control-Allow-Headers')).toContain(
      'Content-Type',
    );
  });

  it('returns JSON and CORS headers for a malformed path', async () => {
    const response = await worker.fetch(
      new Request('https://example.com/v1/illusts/%zz/regions'),
      workerEnv,
    );

    expect(response.status).toBe(400);
    expect(await readJson(response)).toEqual({ error: 'bad_request' });
    expect(response.headers.get('Access-Control-Allow-Origin')).toBe('*');
  });

  it('adds CORS headers to a health response', async () => {
    const response = await worker.fetch(
      new Request('https://example.com/health'),
      workerEnv,
    );

    expect(response.headers.get('Access-Control-Allow-Origin')).toBe('*');
  });
});
