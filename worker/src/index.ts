import type { Env } from './env';

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    void env;
    const url = new URL(request.url);
    if (request.method === 'GET' && url.pathname === '/health') {
      return Response.json({ ok: true });
    }

    return Response.json({ error: 'not_found' }, { status: 404 });
  },
};
