import { isLanguageCode } from '../../src/lib/languages';
import { requireUser } from './auth';
import { randomId } from './crypto';
import type { Env } from './env';
import { error, json } from './http';
import { restrictedResponse, restrictionUntil } from './moderation';

const KNOWN_FLAGS = new Set(['long_text', 'no_translation', 'duplicate']);
const MAX_TEXT_LENGTH = 2000;
const MAX_PAGE_INDEX = 199;

type Box = {
  x: number;
  y: number;
  width: number;
  height: number;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

async function readJson(request: Request): Promise<unknown> {
  try {
    const value: unknown = await request.json();
    return value;
  } catch {
    return null;
  }
}

function parseFlags(value: unknown): string[] | null {
  if (!Array.isArray(value)) {
    return null;
  }

  const flags: string[] = [];
  for (const entry of value) {
    if (
      typeof entry === 'string' &&
      KNOWN_FLAGS.has(entry) &&
      !flags.includes(entry)
    ) {
      flags.push(entry);
    }
  }
  return flags;
}

function parseText(value: unknown): string | null {
  if (typeof value !== 'string') {
    return null;
  }
  const text = value.trim();
  if (text.length < 1 || text.length > MAX_TEXT_LENGTH) {
    return null;
  }
  return text;
}

function parseLanguage(value: unknown): string | null {
  if (typeof value !== 'string') {
    return null;
  }
  const language = value.trim();
  if (!isLanguageCode(language)) {
    return null;
  }
  return language;
}

function parsePageIndex(value: unknown): number | null {
  if (typeof value !== 'number' || !Number.isInteger(value)) {
    return null;
  }
  if (value < 0 || value > MAX_PAGE_INDEX) {
    return null;
  }
  return value;
}

function parseBox(value: unknown): Box | null {
  if (!isRecord(value)) {
    return null;
  }

  const { x, y, width, height } = value;
  if (
    typeof x !== 'number' ||
    typeof y !== 'number' ||
    typeof width !== 'number' ||
    typeof height !== 'number' ||
    !Number.isFinite(x) ||
    !Number.isFinite(y) ||
    !Number.isFinite(width) ||
    !Number.isFinite(height)
  ) {
    return null;
  }

  if (width <= 0 || height <= 0) {
    return null;
  }
  if (x < 0 || y < 0 || x + width > 1 || y + height > 1) {
    return null;
  }

  return { x, y, width, height };
}

function nowIso(): string {
  return new Date().toISOString();
}

export async function createRegion(
  request: Request,
  env: Env,
  illustId: string,
): Promise<Response> {
  const user = await requireUser(request, env);
  if (user instanceof Response) {
    return user;
  }
  const restrictedUntil = restrictionUntil(user);
  if (restrictedUntil) {
    return restrictedResponse(restrictedUntil);
  }

  const body = await readJson(request);
  if (!isRecord(body)) {
    return error('invalid_submission', 400);
  }

  const pageIndex = parsePageIndex(body.pageIndex);
  const box = parseBox(body.box);
  const original = parseText(body.original);
  const flags = parseFlags(body.flags);
  if (
    pageIndex === null ||
    !box ||
    !original ||
    flags === null ||
    body.translation !== undefined
  ) {
    return error('invalid_submission', 400);
  }

  const regionId = randomId();
  await env.DB.prepare(
    `INSERT INTO regions
      (id, illust_id, page_index, x, y, width, height, original, created_at, author_id, flags)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  )
    .bind(
      regionId,
      illustId,
      pageIndex,
      box.x,
      box.y,
      box.width,
      box.height,
      original,
      nowIso(),
      user.id,
      JSON.stringify(flags),
    )
    .run();

  return json({ regionId }, 201);
}

export async function createTranslation(
  request: Request,
  env: Env,
  illustId: string,
  regionId: string,
): Promise<Response> {
  const user = await requireUser(request, env);
  if (user instanceof Response) {
    return user;
  }
  const restrictedUntil = restrictionUntil(user);
  if (restrictedUntil) {
    return restrictedResponse(restrictedUntil);
  }

  const region = await env.DB.prepare(
    `SELECT id FROM regions
     WHERE id = ? AND illust_id = ? AND deleted_at IS NULL`,
  )
    .bind(regionId, illustId)
    .first<{ id: string }>();

  if (!region) {
    return error('not_found', 404);
  }

  const body = await readJson(request);
  if (!isRecord(body)) {
    return error('invalid_submission', 400);
  }

  const language = parseLanguage(body.language);
  const text = parseText(body.text);
  const flags = parseFlags(body.flags);
  if (!language || !text || flags === null) {
    return error('invalid_submission', 400);
  }

  const candidateId = randomId();
  await env.DB.prepare(
    `INSERT INTO candidates
      (id, region_id, language, text, author_id, created_at, flags)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
  )
    .bind(
      candidateId,
      regionId,
      language,
      text,
      user.id,
      nowIso(),
      JSON.stringify(flags),
    )
    .run();

  return json({ candidateId }, 201);
}
