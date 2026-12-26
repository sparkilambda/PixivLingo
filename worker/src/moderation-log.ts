import { oneOf } from '../../src/lib/guards';
import {
  MODERATION_ACTIONS,
  MODERATION_LOG_PAGE_SIZE,
  MODERATION_TARGETS,
  REPORT_KINDS,
  type ModerationLogEntry,
  type ModerationLogPage,
  type ReportKind,
  type ReportPerson,
} from '../../src/lib/types';
import type { Env } from './env';
import { error, json } from './http';

type LogRow = {
  id: string;
  action: string;
  target_type: string;
  target_id: string;
  until: string | null;
  created_at: string;
  actor_id: string;
  actor_name: string;
  region_illust_id: string | null;
  candidate_illust_id: string | null;
  user_name: string | null;
  report_kind: string | null;
};

function person(id: string, name: string | null): ReportPerson {
  return { id, name: name && name.length > 0 ? name : id };
}

function parseCursor(
  value: string | null,
): { createdAt: string; id: string } | null {
  if (!value) {
    return null;
  }
  const split = value.indexOf('|');
  if (split <= 0 || split === value.length - 1) {
    return null;
  }
  return { createdAt: value.slice(0, split), id: value.slice(split + 1) };
}

function toEntry(row: LogRow): ModerationLogEntry | null {
  if (
    !oneOf(MODERATION_ACTIONS, row.action) ||
    !oneOf(MODERATION_TARGETS, row.target_type)
  ) {
    return null;
  }
  const reportKind: ReportKind | null = oneOf(REPORT_KINDS, row.report_kind)
    ? row.report_kind
    : null;
  return {
    id: row.id,
    action: row.action,
    targetType: row.target_type,
    targetId: row.target_id,
    until: row.until,
    createdAt: row.created_at,
    actor: person(row.actor_id, row.actor_name),
    illustId: row.region_illust_id ?? row.candidate_illust_id,
    reportKind,
    targetName: row.user_name,
  };
}

const LOG_SELECT = `SELECT
  a.id,
  a.action,
  a.target_type,
  a.target_id,
  a.until,
  a.created_at,
  a.actor_id,
  COALESCE(au.display_name, au.username, a.actor_id) AS actor_name,
  rg.illust_id AS region_illust_id,
  cr.illust_id AS candidate_illust_id,
  COALESCE(tu.display_name, tu.username, tu.id) AS user_name,
  rp.kind AS report_kind
FROM moderation_actions a
JOIN users au ON au.id = a.actor_id
LEFT JOIN regions rg ON a.target_type = 'region' AND rg.id = a.target_id
LEFT JOIN candidates c ON a.target_type = 'candidate' AND c.id = a.target_id
LEFT JOIN regions cr ON cr.id = c.region_id
LEFT JOIN users tu ON a.target_type = 'user' AND tu.id = a.target_id
LEFT JOIN reports rp ON a.target_type = 'report' AND rp.id = a.target_id`;

export async function listModerationLog(
  request: Request,
  env: Env,
): Promise<Response> {
  const url = new URL(request.url);
  const cursorValue = url.searchParams.get('cursor');
  const cursor = parseCursor(cursorValue);
  if (cursorValue && !cursor) {
    return error('invalid', 400);
  }

  const limit = MODERATION_LOG_PAGE_SIZE + 1;
  const query = cursor
    ? `${LOG_SELECT}
       WHERE a.created_at < ? OR (a.created_at = ? AND a.id < ?)
       ORDER BY a.created_at DESC, a.id DESC
       LIMIT ?`
    : `${LOG_SELECT}
       ORDER BY a.created_at DESC, a.id DESC
       LIMIT ?`;

  const statement = cursor
    ? env.DB.prepare(query).bind(
        cursor.createdAt,
        cursor.createdAt,
        cursor.id,
        limit,
      )
    : env.DB.prepare(query).bind(limit);

  const result = await statement.all<LogRow>();
  const rows = result.results;
  const pageRows = rows.slice(0, MODERATION_LOG_PAGE_SIZE);
  const entries = pageRows
    .map(toEntry)
    .filter((entry): entry is ModerationLogEntry => entry !== null);
  const last = pageRows[pageRows.length - 1];
  const page: ModerationLogPage = {
    entries,
    nextCursor:
      rows.length > MODERATION_LOG_PAGE_SIZE && last
        ? `${last.created_at}|${last.id}`
        : null,
  };
  return json(page);
}
