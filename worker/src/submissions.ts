import { isRecord } from '../../src/lib/guards';
import { isLanguageCode } from '../../src/lib/languages';
import { LONG_TEXT_LIMIT } from '../../src/lib/moderation';
import { MODERATION_FLAGS, type ModerationFlag } from '../../src/lib/types';
import type { SessionUser } from './auth';
import { parseBox } from './box';
import { randomId } from './crypto';
import type { Env } from './env';
import { error, json, nowIso, readJsonBody } from './http';
import { unlockStatements } from './achievements';
import { restrictedResponse, restrictionUntil } from './moderation';
import { parseOptionalPost, upsertPostStatement } from './posts';

const MAX_TEXT_LENGTH = 2000;
const MAX_PAGE_INDEX = 199;

function parseFlags(value: unknown): string[] | null {
  if (!Array.isArray(value)) {
    return null;
  }

  const flags: string[] = [];
  for (const entry of value) {
    if (
      typeof entry === 'string' &&
      MODERATION_FLAGS.some((flag) => flag === entry) &&
      !flags.includes(entry)
    ) {
      flags.push(entry);
    }
  }
  return flags;
}

function mergeFlags(
  clientFlags: string[],
  text: string,
  kind: 'region' | 'translation',
): ModerationFlag[] {
  const flags = new Set<ModerationFlag>();
  for (const flag of MODERATION_FLAGS) {
    if (clientFlags.includes(flag)) {
      flags.add(flag);
    }
  }
  if (text.length > LONG_TEXT_LIMIT) {
    flags.add('long_text');
  }
  if (kind === 'region') {
    flags.add('no_translation');
  }
  return MODERATION_FLAGS.filter((flag) => flags.has(flag));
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

export async function createRegion(
  request: Request,
  env: Env,
  illustId: string,
  user: SessionUser,
): Promise<Response> {
  const restrictedUntil = restrictionUntil(user);
  if (restrictedUntil) {
    return restrictedResponse(restrictedUntil);
  }

  const body = await readJsonBody(request);
  if (!isRecord(body)) {
    return error('invalid_submission', 400);
  }

  const pageIndex = parsePageIndex(body.pageIndex);
  const box = parseBox(body.box);
  const original = parseText(body.original);
  const flags = parseFlags(body.flags);
  const post = parseOptionalPost(body.post);
  if (
    pageIndex === null ||
    !box ||
    !original ||
    flags === null ||
    body.translation !== undefined
  ) {
    return error('invalid_submission', 400);
  }
  if (post === null) {
    return error('invalid_post', 400);
  }

  const regionId = randomId();
  const stamped = nowIso();
  const statements: D1PreparedStatement[] = [
    env.DB.prepare(
      `INSERT INTO regions
        (id, illust_id, page_index, x, y, width, height, original, created_at, author_id, flags)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).bind(
      regionId,
      illustId,
      pageIndex,
      box.x,
      box.y,
      box.width,
      box.height,
      original,
      stamped,
      user.id,
      JSON.stringify(mergeFlags(flags, original, 'region')),
    ),
  ];
  if (post) {
    statements.push(upsertPostStatement(env, illustId, post, stamped));
  }
  statements.push(
    ...unlockStatements(env, user.id, 'regions', regionId, stamped),
  );
  await env.DB.batch(statements);

  return json({ regionId }, 201);
}

export async function createTranslation(
  request: Request,
  env: Env,
  illustId: string,
  regionId: string,
  user: SessionUser,
): Promise<Response> {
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

  const body = await readJsonBody(request);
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
  const stamped = nowIso();
  await env.DB.batch([
    env.DB.prepare(
      `INSERT INTO candidates
        (id, region_id, language, text, author_id, created_at, flags)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    ).bind(
      candidateId,
      regionId,
      language,
      text,
      user.id,
      stamped,
      JSON.stringify(mergeFlags(flags, text, 'translation')),
    ),
    ...unlockStatements(env, user.id, 'translations', candidateId, stamped),
  ]);

  return json({ regionId, candidateId }, 201);
}
