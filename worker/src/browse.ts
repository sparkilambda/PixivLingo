import { isLanguageCode, type LanguageCode } from '../../src/lib/languages';
import { parsePostMeta } from '../../src/lib/posts';
import {
  BROWSE_PAGE_SIZE,
  BROWSE_QUERY_MAX,
  type BrowseRecentPage,
  type BrowseRegionEntry,
  type BrowseRequestedEntry,
  type BrowseRequestedPage,
  type BrowseTranslatedEntry,
  type BrowseTranslatedPage,
  type BrowseTranslationEntry,
  type BrowseUntranslatedPage,
  type PostMeta,
} from '../../src/lib/types';
import type { ResolvedSession } from './auth';
import type { Env } from './env';
import { error, json } from './http';

type PostJoin = {
  title: string | null;
  artist_name: string | null;
  artist_id: string | null;
  r18: number | null;
};

type TimeCursor = { at: string; id: string };
type CountCursor = { count: number; illustId: string };

function parseTimeCursor(value: string | null): TimeCursor | null {
  if (!value) {
    return null;
  }
  const split = value.indexOf('|');
  if (split <= 0 || split === value.length - 1) {
    return null;
  }
  return { at: value.slice(0, split), id: value.slice(split + 1) };
}

function parseCountCursor(value: string | null): CountCursor | null {
  if (!value) {
    return null;
  }
  const split = value.indexOf('|');
  if (split <= 0 || split === value.length - 1) {
    return null;
  }
  const count = Number(value.slice(0, split));
  if (!Number.isInteger(count) || count < 1) {
    return null;
  }
  return { count, illustId: value.slice(split + 1) };
}

function postFromRow(row: PostJoin): PostMeta | null {
  if (
    row.title === null ||
    row.artist_name === null ||
    (row.r18 !== 0 && row.r18 !== 1)
  ) {
    return null;
  }
  return parsePostMeta({
    title: row.title,
    artistName: row.artist_name,
    artistId: row.artist_id,
    r18: row.r18 === 1,
  });
}

function optionalLanguage(
  value: string | null,
): LanguageCode | null | undefined {
  if (value === null || value === '') {
    return null;
  }
  if (!isLanguageCode(value)) {
    return undefined;
  }
  return value;
}

function likePattern(query: string): string {
  return `%${query.replaceAll('\\', '\\\\').replaceAll('%', '\\%').replaceAll('_', '\\_')}%`;
}

export function placeholders(count: number): string {
  return Array.from({ length: count }, () => '?').join(', ');
}

type FollowFilter = {
  followerId: string;
  seeHidden: boolean;
};

const FOLLOWED_AUTHORS = `c.author_id IN (
  SELECT f.followee_id FROM follows f JOIN users u ON u.id = f.followee_id
  WHERE f.follower_id = ?
    AND (? = 1 OR (u.profile_visibility = 'public' AND u.hide_activity = 0))
)`;

function parseFollowing(value: string | null): boolean | undefined {
  if (value === null || value === '') {
    return false;
  }
  if (value === '1') {
    return true;
  }
  return undefined;
}

function followFilterFor(
  request: Request,
  caller: ResolvedSession | null,
): FollowFilter | Response | null {
  const following = parseFollowing(
    new URL(request.url).searchParams.get('following'),
  );
  if (following === undefined) {
    return error('invalid', 400);
  }
  if (!following) {
    return null;
  }
  if (!caller) {
    return error('unauthorized', 401);
  }
  return {
    followerId: caller.id,
    seeHidden: caller.role === 'moderator',
  };
}

function pushFollowFilter(
  filters: string[],
  binds: (string | number)[],
  follow: FollowFilter | null,
): void {
  if (!follow) {
    return;
  }
  filters.push(FOLLOWED_AUTHORS);
  binds.push(follow.followerId, follow.seeHidden ? 1 : 0);
}

/** Non-deleted translation languages for each illust that has any. */
export async function languagesByIllust(
  env: Env,
  illustIds: string[],
  follow: FollowFilter | null = null,
): Promise<Map<string, LanguageCode[]>> {
  const map = new Map<string, LanguageCode[]>();
  if (illustIds.length === 0) {
    return map;
  }
  const filters = [
    `r.illust_id IN (${placeholders(illustIds.length)})`,
    'c.deleted_at IS NULL',
    'r.deleted_at IS NULL',
  ];
  const binds: (string | number)[] = [...illustIds];
  pushFollowFilter(filters, binds, follow);
  const rows = await env.DB.prepare(
    `SELECT DISTINCT r.illust_id, c.language
     FROM candidates c
     JOIN regions r ON r.id = c.region_id
     WHERE ${filters.join(' AND ')}`,
  )
    .bind(...binds)
    .all<{ illust_id: string; language: string }>();
  for (const row of rows.results) {
    if (!isLanguageCode(row.language)) {
      continue;
    }
    const list = map.get(row.illust_id) ?? [];
    if (!list.includes(row.language)) {
      list.push(row.language);
    }
    map.set(row.illust_id, list);
  }
  for (const list of map.values()) {
    list.sort();
  }
  return map;
}

export async function listTranslated(
  request: Request,
  env: Env,
  caller: ResolvedSession | null = null,
): Promise<Response> {
  const url = new URL(request.url);
  const language = optionalLanguage(url.searchParams.get('language'));
  if (language === undefined) {
    return error('invalid_language', 400);
  }
  const rawQuery = url.searchParams.get('q');
  const query = rawQuery === null ? '' : rawQuery.trim();
  if (query.length > BROWSE_QUERY_MAX) {
    return error('invalid', 400);
  }
  const cursorValue = url.searchParams.get('cursor');
  const cursor = parseTimeCursor(cursorValue);
  if (cursorValue && !cursor) {
    return error('invalid', 400);
  }
  const follow = followFilterFor(request, caller);
  if (follow instanceof Response) {
    return follow;
  }

  const pattern = query.length > 0 ? likePattern(query) : null;
  const limit = BROWSE_PAGE_SIZE + 1;
  const filters: string[] = ['c.deleted_at IS NULL', 'r.deleted_at IS NULL'];
  const binds: (string | number)[] = [];
  if (language) {
    filters.push('c.language = ?');
    binds.push(language);
  }
  if (pattern) {
    filters.push(
      `(p.title LIKE ? ESCAPE '\\' OR p.artist_name LIKE ? ESCAPE '\\')`,
    );
    binds.push(pattern, pattern);
  }
  pushFollowFilter(filters, binds, follow);

  const grouped = `SELECT
      r.illust_id AS illust_id,
      MAX(c.created_at) AS last_translated_at,
      p.title AS title,
      p.artist_name AS artist_name,
      p.artist_id AS artist_id,
      p.r18 AS r18
    FROM candidates c
    JOIN regions r ON r.id = c.region_id
    LEFT JOIN posts p ON p.illust_id = r.illust_id
    WHERE ${filters.join(' AND ')}
    GROUP BY r.illust_id`;

  const sql = cursor
    ? `SELECT * FROM (${grouped})
       WHERE last_translated_at < ? OR (last_translated_at = ? AND illust_id < ?)
       ORDER BY last_translated_at DESC, illust_id DESC
       LIMIT ?`
    : `SELECT * FROM (${grouped})
       ORDER BY last_translated_at DESC, illust_id DESC
       LIMIT ?`;

  const statement = cursor
    ? env.DB.prepare(sql).bind(...binds, cursor.at, cursor.at, cursor.id, limit)
    : env.DB.prepare(sql).bind(...binds, limit);

  const result = await statement.all<
    PostJoin & { illust_id: string; last_translated_at: string }
  >();
  const rows = result.results;
  const pageRows = rows.slice(0, BROWSE_PAGE_SIZE);
  const languages = await languagesByIllust(
    env,
    pageRows.map((row) => row.illust_id),
    follow,
  );
  const entries: BrowseTranslatedEntry[] = pageRows.map((row) => ({
    illustId: row.illust_id,
    post: postFromRow(row),
    languages: languages.get(row.illust_id) ?? [],
    lastTranslatedAt: row.last_translated_at,
  }));
  const last = pageRows[pageRows.length - 1];
  const page: BrowseTranslatedPage = {
    entries,
    nextCursor:
      rows.length > BROWSE_PAGE_SIZE && last
        ? `${last.last_translated_at}|${last.illust_id}`
        : null,
  };
  return json(page);
}

export async function listRequested(
  request: Request,
  env: Env,
): Promise<Response> {
  const url = new URL(request.url);
  const languageValue = url.searchParams.get('language');
  if (!isLanguageCode(languageValue)) {
    return error('invalid_language', 400);
  }
  const language = languageValue;
  const cursorValue = url.searchParams.get('cursor');
  const cursor = parseCountCursor(cursorValue);
  if (cursorValue && !cursor) {
    return error('invalid', 400);
  }

  const limit = BROWSE_PAGE_SIZE + 1;
  const grouped = `SELECT
      tr.illust_id AS illust_id,
      COUNT(*) AS n,
      p.title AS title,
      p.artist_name AS artist_name,
      p.artist_id AS artist_id,
      p.r18 AS r18,
      EXISTS (
        SELECT 1
        FROM candidates c
        JOIN regions r ON r.id = c.region_id
        WHERE r.illust_id = tr.illust_id
          AND r.deleted_at IS NULL
          AND c.deleted_at IS NULL
          AND c.language = ?
      ) AS has_translations
    FROM translation_requests tr
    LEFT JOIN posts p ON p.illust_id = tr.illust_id
    WHERE tr.language = ?
    GROUP BY tr.illust_id`;

  const sql = cursor
    ? `SELECT * FROM (${grouped})
       WHERE n < ? OR (n = ? AND illust_id > ?)
       ORDER BY n DESC, illust_id ASC
       LIMIT ?`
    : `SELECT * FROM (${grouped})
       ORDER BY n DESC, illust_id ASC
       LIMIT ?`;

  const statement = cursor
    ? env.DB.prepare(sql).bind(
        language,
        language,
        cursor.count,
        cursor.count,
        cursor.illustId,
        limit,
      )
    : env.DB.prepare(sql).bind(language, language, limit);

  const result = await statement.all<
    PostJoin & {
      illust_id: string;
      n: number;
      has_translations: number;
    }
  >();
  const rows = result.results;
  const pageRows = rows.slice(0, BROWSE_PAGE_SIZE);
  const entries: BrowseRequestedEntry[] = pageRows.map((row) => ({
    illustId: row.illust_id,
    post: postFromRow(row),
    count: row.n,
    hasTranslations: row.has_translations === 1,
  }));
  const last = pageRows[pageRows.length - 1];
  const page: BrowseRequestedPage = {
    entries,
    nextCursor:
      rows.length > BROWSE_PAGE_SIZE && last
        ? `${last.n}|${last.illust_id}`
        : null,
  };
  return json(page);
}

export async function listRecent(
  request: Request,
  env: Env,
  caller: ResolvedSession | null = null,
): Promise<Response> {
  const url = new URL(request.url);
  const language = optionalLanguage(url.searchParams.get('language'));
  if (language === undefined) {
    return error('invalid_language', 400);
  }
  const cursorValue = url.searchParams.get('cursor');
  const cursor = parseTimeCursor(cursorValue);
  if (cursorValue && !cursor) {
    return error('invalid', 400);
  }
  const follow = followFilterFor(request, caller);
  if (follow instanceof Response) {
    return follow;
  }

  const limit = BROWSE_PAGE_SIZE + 1;
  const filters: string[] = ['c.deleted_at IS NULL', 'r.deleted_at IS NULL'];
  const binds: (string | number)[] = [];
  if (language) {
    filters.push('c.language = ?');
    binds.push(language);
  }
  pushFollowFilter(filters, binds, follow);
  if (cursor) {
    filters.push('(c.created_at < ? OR (c.created_at = ? AND c.id < ?))');
    binds.push(cursor.at, cursor.at, cursor.id);
  }
  binds.push(limit);

  const result = await env.DB.prepare(
    `SELECT
       c.id AS id,
       c.language AS language,
       c.text AS text,
       c.created_at AS created_at,
       r.illust_id AS illust_id,
       r.original AS original,
       COALESCE(u.display_name, u.username, c.author_id) AS author_name,
       p.title AS title,
       p.artist_name AS artist_name,
       p.artist_id AS artist_id,
       p.r18 AS r18
     FROM candidates c
     JOIN regions r ON r.id = c.region_id
     LEFT JOIN users u ON u.id = c.author_id
     LEFT JOIN posts p ON p.illust_id = r.illust_id
     WHERE ${filters.join(' AND ')}
     ORDER BY c.created_at DESC, c.id DESC
     LIMIT ?`,
  )
    .bind(...binds)
    .all<
      PostJoin & {
        id: string;
        language: string;
        text: string;
        created_at: string;
        illust_id: string;
        original: string;
        author_name: string;
      }
    >();

  const rows = result.results;
  const pageRows = rows.slice(0, BROWSE_PAGE_SIZE);
  const entries: BrowseTranslationEntry[] = [];
  for (const row of pageRows) {
    if (!isLanguageCode(row.language)) {
      continue;
    }
    entries.push({
      illustId: row.illust_id,
      post: postFromRow(row),
      candidateId: row.id,
      language: row.language,
      text: row.text,
      original: row.original,
      authorName: row.author_name,
      createdAt: row.created_at,
    });
  }
  const last = pageRows[pageRows.length - 1];
  const page: BrowseRecentPage = {
    entries,
    nextCursor:
      rows.length > BROWSE_PAGE_SIZE && last
        ? `${last.created_at}|${last.id}`
        : null,
  };
  return json(page);
}

export async function listUntranslated(
  request: Request,
  env: Env,
): Promise<Response> {
  const url = new URL(request.url);
  const language = optionalLanguage(url.searchParams.get('language'));
  if (language === undefined) {
    return error('invalid_language', 400);
  }
  const cursorValue = url.searchParams.get('cursor');
  const cursor = parseTimeCursor(cursorValue);
  if (cursorValue && !cursor) {
    return error('invalid', 400);
  }

  const limit = BROWSE_PAGE_SIZE + 1;
  const filters: string[] = [
    'r.deleted_at IS NULL',
    `NOT EXISTS (
       SELECT 1 FROM candidates c
       WHERE c.region_id = r.id
         AND c.deleted_at IS NULL
         AND (? IS NULL OR c.language = ?)
     )`,
  ];
  const binds: (string | number | null)[] = [language, language];
  if (cursor) {
    filters.push('(r.created_at > ? OR (r.created_at = ? AND r.id > ?))');
    binds.push(cursor.at, cursor.at, cursor.id);
  }
  binds.push(limit);

  const result = await env.DB.prepare(
    `SELECT
       r.id AS id,
       r.illust_id AS illust_id,
       r.page_index AS page_index,
       r.original AS original,
       r.created_at AS created_at,
       p.title AS title,
       p.artist_name AS artist_name,
       p.artist_id AS artist_id,
       p.r18 AS r18
     FROM regions r
     LEFT JOIN posts p ON p.illust_id = r.illust_id
     WHERE ${filters.join(' AND ')}
     ORDER BY r.created_at ASC, r.id ASC
     LIMIT ?`,
  )
    .bind(...binds)
    .all<
      PostJoin & {
        id: string;
        illust_id: string;
        page_index: number;
        original: string;
        created_at: string;
      }
    >();

  const rows = result.results;
  const pageRows = rows.slice(0, BROWSE_PAGE_SIZE);
  const entries: BrowseRegionEntry[] = pageRows.map((row) => ({
    illustId: row.illust_id,
    post: postFromRow(row),
    regionId: row.id,
    original: row.original,
    pageIndex: row.page_index,
    createdAt: row.created_at,
  }));
  const last = pageRows[pageRows.length - 1];
  const page: BrowseUntranslatedPage = {
    entries,
    nextCursor:
      rows.length > BROWSE_PAGE_SIZE && last
        ? `${last.created_at}|${last.id}`
        : null,
  };
  return json(page);
}
