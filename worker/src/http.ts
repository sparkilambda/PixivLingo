import { isRecord } from '../../src/lib/guards';

export { isRecord };

export function json(data: unknown, status = 200): Response {
  return Response.json(data, { status });
}

export function error(code: string, status: number): Response {
  return json({ error: code }, status);
}

export function empty(status = 204): Response {
  return new Response(null, { status });
}

export function isNumericId(value: string): boolean {
  return /^[0-9]+$/.test(value);
}

export function nowIso(now = Date.now()): string {
  return new Date(now).toISOString();
}

export function methodNotAllowed(): Response {
  return error('method_not_allowed', 405);
}

export async function readJsonBody(request: Request): Promise<unknown> {
  try {
    const value: unknown = await request.json();
    return value;
  } catch {
    return null;
  }
}
