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
