import { isRecord, oneOf, parseBoxInRange } from '../../src/lib/guards';
import {
  REPORT_NOTE_MAX,
  REPORT_PAGE_SIZE,
  REPORT_RATE_LIMIT,
  REPORT_REASONS,
  type NormalizedBox,
  type Report,
  type ReportAction,
  type ReportKind,
  type ReportPage,
  type ReportPerson,
  type ReportReason,
} from '../../src/lib/types';
import type { SessionUser } from './auth';
import { randomId } from './crypto';
import type { Env } from './env';
import { empty, error, json, nowIso, readJsonBody } from './http';
import {
  auditStatement,
  candidateDeleteStatements,
  parseRegionEdit,
  regionEditStatements,
  restrictedResponse,
  restrictionUntil,
  writeBatch,
  writeWithAudit,
  type RegionEdit,
} from './moderation';

const REPORT_RATE_WINDOW_MS = 60 * 60 * 1000;
const OPEN_REPORT_GUARD = ` AND EXISTS (
  SELECT 1 FROM reports WHERE id = ? AND status = 'open'
)`;

type RegionRow = {
  id: string;
  illust_id: string;
  page_index: number;
  x: number;
  y: number;
  width: number;
  height: number;
  original: string;
  author_id: string | null;
  deleted_at: string | null;
};

type CandidateRow = {
  id: string;
  region_id: string;
  language: string;
  text: string;
  author_id: string;
  deleted_at: string | null;
};

type ReportRow = {
  id: string;
  kind: string;
  reporter_id: string;
  region_id: string;
  candidate_id: string | null;
  reason: string | null;
  note: string | null;
  suggested_text: string | null;
  suggested_x: number | null;
  suggested_y: number | null;
  suggested_w: number | null;
  suggested_h: number | null;
  status: string;
  created_at: string;
  reporter_name: string;
  region_illust_id: string;
  region_page_index: number;
  region_original: string;
  region_x: number;
  region_y: number;
  region_width: number;
  region_height: number;
  region_deleted_at: string | null;
  region_author_id: string | null;
  region_author_name: string | null;
  candidate_language: string | null;
  candidate_text: string | null;
  candidate_deleted_at: string | null;
  candidate_author_id: string | null;
  candidate_author_name: string | null;
};

function parseNote(value: unknown): string | null | undefined {
  if (value === undefined || value === null) {
    return null;
  }
  if (typeof value !== 'string') {
    return undefined;
  }
  const note = value.trim();
  if (note.length === 0) {
    return null;
  }
  if (note.length > REPORT_NOTE_MAX) {
    return undefined;
  }
  return note;
}

function parseReason(value: unknown): ReportReason | null {
  return oneOf(REPORT_REASONS, value) ? value : null;
}

function boxesEqual(
  left: NormalizedBox,
  right: { x: number; y: number; width: number; height: number },
): boolean {
  return (
    left.x === right.x &&
    left.y === right.y &&
    left.width === right.width &&
    left.height === right.height
  );
}

function person(id: string, name: string | null): ReportPerson {
  return { id, name: name && name.length > 0 ? name : id };
}

function suggestedBox(row: ReportRow): NormalizedBox | null {
  if (
    row.suggested_x === null ||
    row.suggested_y === null ||
    row.suggested_w === null ||
    row.suggested_h === null
  ) {
    return null;
  }
  return {
    x: row.suggested_x,
    y: row.suggested_y,
    width: row.suggested_w,
    height: row.suggested_h,
  };
}

function toReport(row: ReportRow): Report | null {
  if (row.kind !== 'translation' && row.kind !== 'region_edit') {
    return null;
  }
  const kind: ReportKind = row.kind;
  const reason = parseReason(row.reason);
  if (kind === 'translation' && !reason) {
    return null;
  }

  const candidate =
    kind === 'translation' &&
    row.candidate_id &&
    row.candidate_language &&
    row.candidate_text &&
    row.candidate_author_id
      ? {
          id: row.candidate_id,
          language: row.candidate_language,
          text: row.candidate_text,
          deleted:
            row.candidate_deleted_at !== null || row.region_deleted_at !== null,
          author: person(row.candidate_author_id, row.candidate_author_name),
        }
      : null;

  return {
    id: row.id,
    kind,
    reason: kind === 'translation' ? reason : null,
    note: row.note,
    createdAt: row.created_at,
    reporter: person(row.reporter_id, row.reporter_name),
    region: {
      id: row.region_id,
      illustId: row.region_illust_id,
      pageIndex: row.region_page_index,
      original: row.region_original,
      box: {
        x: row.region_x,
        y: row.region_y,
        width: row.region_width,
        height: row.region_height,
      },
      deleted: row.region_deleted_at !== null,
      author: row.region_author_id
        ? person(row.region_author_id, row.region_author_name)
        : null,
    },
    candidate,
    suggestedText: row.suggested_text,
    suggestedBox: suggestedBox(row),
  };
}

const REPORT_SELECT = `SELECT
  r.id,
  r.kind,
  r.reporter_id,
  r.region_id,
  r.candidate_id,
  r.reason,
  r.note,
  r.suggested_text,
  r.suggested_x,
  r.suggested_y,
  r.suggested_w,
  r.suggested_h,
  r.status,
  r.created_at,
  COALESCE(ru.display_name, ru.username, r.reporter_id) AS reporter_name,
  rg.illust_id AS region_illust_id,
  rg.page_index AS region_page_index,
  rg.original AS region_original,
  rg.x AS region_x,
  rg.y AS region_y,
  rg.width AS region_width,
  rg.height AS region_height,
  rg.deleted_at AS region_deleted_at,
  rg.author_id AS region_author_id,
  COALESCE(rau.display_name, rau.username, rg.author_id) AS region_author_name,
  c.language AS candidate_language,
  c.text AS candidate_text,
  c.deleted_at AS candidate_deleted_at,
  c.author_id AS candidate_author_id,
  COALESCE(cau.display_name, cau.username, c.author_id) AS candidate_author_name
FROM reports r
JOIN users ru ON ru.id = r.reporter_id
JOIN regions rg ON rg.id = r.region_id
LEFT JOIN users rau ON rau.id = rg.author_id
LEFT JOIN candidates c ON c.id = r.candidate_id
LEFT JOIN users cau ON cau.id = c.author_id`;

async function recentReports(
  env: Env,
  userId: string,
  now: number,
): Promise<number> {
  const since = nowIso(now - REPORT_RATE_WINDOW_MS);
  const row = await env.DB.prepare(
    `SELECT COUNT(*) AS n FROM reports
     WHERE reporter_id = ? AND created_at >= ?`,
  )
    .bind(userId, since)
    .first<{ n: number }>();
  return row?.n ?? 0;
}

async function hasOpenReport(
  env: Env,
  reporterId: string,
  kind: ReportKind,
  regionId: string,
  candidateId: string | null,
): Promise<boolean> {
  const row = await env.DB.prepare(
    `SELECT id FROM reports
     WHERE reporter_id = ? AND kind = ? AND region_id = ?
       AND IFNULL(candidate_id, '') = IFNULL(?, '')
       AND status = 'open'
     LIMIT 1`,
  )
    .bind(reporterId, kind, regionId, candidateId)
    .first<{ id: string }>();
  return row !== null;
}

async function regionHasLiveCandidate(
  env: Env,
  regionId: string,
): Promise<boolean> {
  const row = await env.DB.prepare(
    `SELECT id FROM candidates
     WHERE region_id = ? AND deleted_at IS NULL
     LIMIT 1`,
  )
    .bind(regionId)
    .first<{ id: string }>();
  return row !== null;
}

function uniqueOpenReport(caught: unknown): boolean {
  const message = caught instanceof Error ? caught.message : String(caught);
  return message.includes('UNIQUE') && message.includes('reports');
}

export async function createReport(
  request: Request,
  env: Env,
  user: SessionUser,
): Promise<Response> {
  const until = restrictionUntil(user);
  if (until) {
    return restrictedResponse(until);
  }

  const body = await readJsonBody(request);
  if (!isRecord(body) || typeof body.kind !== 'string') {
    return error('invalid', 400);
  }

  const note = parseNote(body.note);
  if (note === undefined) {
    return error('invalid', 400);
  }

  if (body.kind === 'translation') {
    return createTranslationReport(env, user, body, note);
  }
  if (body.kind === 'region_edit') {
    return createRegionEditReport(env, user, body, note);
  }
  return error('invalid', 400);
}

async function createTranslationReport(
  env: Env,
  user: SessionUser,
  body: Record<string, unknown>,
  note: string | null,
): Promise<Response> {
  if (typeof body.candidateId !== 'string' || body.candidateId.length === 0) {
    return error('invalid', 400);
  }
  const reason = parseReason(body.reason);
  if (!reason) {
    return error('invalid', 400);
  }
  if (reason === 'other' && !note) {
    return error('invalid', 400);
  }

  const candidate = await env.DB.prepare(
    `SELECT c.id, c.region_id, c.language, c.text, c.author_id, c.deleted_at
     FROM candidates c
     JOIN regions r ON r.id = c.region_id
     WHERE c.id = ? AND c.deleted_at IS NULL AND r.deleted_at IS NULL`,
  )
    .bind(body.candidateId)
    .first<CandidateRow>();
  if (!candidate) {
    return error('not_found', 404);
  }
  if (candidate.author_id === user.id) {
    return error('forbidden', 403);
  }

  return insertReport(env, user, {
    kind: 'translation',
    regionId: candidate.region_id,
    candidateId: candidate.id,
    reason,
    note,
    suggestedText: null,
    suggestedBox: null,
  });
}

async function createRegionEditReport(
  env: Env,
  user: SessionUser,
  body: Record<string, unknown>,
  note: string | null,
): Promise<Response> {
  if (typeof body.regionId !== 'string' || body.regionId.length === 0) {
    return error('invalid', 400);
  }
  if (user.role === 'moderator') {
    return error('forbidden', 403);
  }

  const edit = parseRegionEdit(body);
  if (!edit) {
    return error('invalid', 400);
  }

  const region = await env.DB.prepare(
    `SELECT id, illust_id, page_index, x, y, width, height, original, author_id, deleted_at
     FROM regions
     WHERE id = ? AND deleted_at IS NULL`,
  )
    .bind(body.regionId)
    .first<RegionRow>();
  if (!region) {
    return error('not_found', 404);
  }

  const isAuthor = region.author_id === user.id;
  if (isAuthor && !(await regionHasLiveCandidate(env, region.id))) {
    return error('forbidden', 403);
  }

  const textChanged =
    edit.original !== undefined && edit.original !== region.original;
  const boxChanged =
    edit.box !== undefined &&
    !boxesEqual(edit.box, {
      x: region.x,
      y: region.y,
      width: region.width,
      height: region.height,
    });
  if (!textChanged && !boxChanged) {
    return error('invalid', 400);
  }

  return insertReport(env, user, {
    kind: 'region_edit',
    regionId: region.id,
    candidateId: null,
    reason: null,
    note,
    suggestedText: textChanged ? (edit.original ?? null) : null,
    suggestedBox: boxChanged ? (edit.box ?? null) : null,
  });
}

async function insertReport(
  env: Env,
  user: SessionUser,
  draft: {
    kind: ReportKind;
    regionId: string;
    candidateId: string | null;
    reason: ReportReason | null;
    note: string | null;
    suggestedText: string | null;
    suggestedBox: NormalizedBox | null;
  },
): Promise<Response> {
  const now = Date.now();
  if ((await recentReports(env, user.id, now)) >= REPORT_RATE_LIMIT) {
    return error('rate_limited', 429);
  }
  if (
    await hasOpenReport(
      env,
      user.id,
      draft.kind,
      draft.regionId,
      draft.candidateId,
    )
  ) {
    return error('already_reported', 409);
  }

  const id = randomId();
  const stamped = nowIso(now);
  try {
    await env.DB.prepare(
      `INSERT INTO reports (
         id, kind, reporter_id, region_id, candidate_id, reason, note,
         suggested_text, suggested_x, suggested_y, suggested_w, suggested_h,
         status, created_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'open', ?)`,
    )
      .bind(
        id,
        draft.kind,
        user.id,
        draft.regionId,
        draft.candidateId,
        draft.reason,
        draft.note,
        draft.suggestedText,
        draft.suggestedBox?.x ?? null,
        draft.suggestedBox?.y ?? null,
        draft.suggestedBox?.width ?? null,
        draft.suggestedBox?.height ?? null,
        stamped,
      )
      .run();
  } catch (caught) {
    if (uniqueOpenReport(caught)) {
      return error('already_reported', 409);
    }
    throw caught;
  }

  return json({ id }, 201);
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

export async function listReports(
  request: Request,
  env: Env,
): Promise<Response> {
  const url = new URL(request.url);
  const cursorValue = url.searchParams.get('cursor');
  const cursor = parseCursor(cursorValue);
  if (cursorValue && !cursor) {
    return error('invalid', 400);
  }

  const limit = REPORT_PAGE_SIZE + 1;
  const query = cursor
    ? `${REPORT_SELECT}
       WHERE r.status = 'open'
         AND (r.created_at > ? OR (r.created_at = ? AND r.id > ?))
       ORDER BY r.created_at ASC, r.id ASC
       LIMIT ?`
    : `${REPORT_SELECT}
       WHERE r.status = 'open'
       ORDER BY r.created_at ASC, r.id ASC
       LIMIT ?`;

  const statement = cursor
    ? env.DB.prepare(query).bind(
        cursor.createdAt,
        cursor.createdAt,
        cursor.id,
        limit,
      )
    : env.DB.prepare(query).bind(limit);

  const result = await statement.all<ReportRow>();
  const rows = result.results;
  const pageRows = rows.slice(0, REPORT_PAGE_SIZE);
  const reports = pageRows
    .map(toReport)
    .filter((report): report is Report => report !== null);
  const last = pageRows[pageRows.length - 1];
  const page: ReportPage = {
    reports,
    nextCursor:
      rows.length > REPORT_PAGE_SIZE && last
        ? `${last.created_at}|${last.id}`
        : null,
  };
  return json(page);
}

function parseAction(value: unknown): ReportAction | null {
  return value === 'resolve' ||
    value === 'dismiss' ||
    value === 'apply' ||
    value === 'delete_target'
    ? value
    : null;
}

export async function resolveReport(
  request: Request,
  env: Env,
  reportId: string,
  actor: SessionUser,
): Promise<Response> {
  const body = await readJsonBody(request);
  const action = isRecord(body) ? parseAction(body.action) : null;
  if (!action) {
    return error('invalid', 400);
  }

  const report = await env.DB.prepare(
    `SELECT id, kind, region_id, candidate_id, suggested_text,
            suggested_x, suggested_y, suggested_w, suggested_h, status
     FROM reports WHERE id = ?`,
  )
    .bind(reportId)
    .first<{
      id: string;
      kind: string;
      region_id: string;
      candidate_id: string | null;
      suggested_text: string | null;
      suggested_x: number | null;
      suggested_y: number | null;
      suggested_w: number | null;
      suggested_h: number | null;
      status: string;
    }>();

  if (!report) {
    return error('not_found', 404);
  }
  if (report.status !== 'open') {
    return error('report_closed', 409);
  }

  if (action === 'dismiss' || action === 'resolve') {
    return closeReport(env, actor, report.id, action);
  }
  if (action === 'apply') {
    return applyReport(env, actor, report);
  }
  return deleteReportTarget(env, actor, report);
}

async function closeReport(
  env: Env,
  actor: SessionUser,
  reportId: string,
  action: 'resolve' | 'dismiss',
): Promise<Response> {
  const stamped = nowIso();
  const status = action === 'dismiss' ? 'dismissed' : 'resolved';
  const auditAction =
    action === 'dismiss' ? 'dismiss_report' : 'resolve_report';
  const changes = await writeWithAudit(
    env,
    env.DB.prepare(
      `UPDATE reports
       SET status = ?, resolved_at = ?, resolved_by = ?
       WHERE id = ? AND status = 'open'`,
    ).bind(status, stamped, actor.id, reportId),
    auditStatement(
      env,
      actor.id,
      auditAction,
      'report',
      reportId,
      stamped,
      `SELECT 1 FROM reports
       WHERE id = ? AND status = ? AND resolved_by = ?`,
      [reportId, status, actor.id],
    ),
  );
  if (changes === 0) {
    return error('report_closed', 409);
  }
  return empty();
}

async function applyReport(
  env: Env,
  actor: SessionUser,
  report: {
    id: string;
    kind: string;
    region_id: string;
    suggested_text: string | null;
    suggested_x: number | null;
    suggested_y: number | null;
    suggested_w: number | null;
    suggested_h: number | null;
  },
): Promise<Response> {
  if (report.kind !== 'region_edit') {
    return error('invalid', 400);
  }

  const region = await env.DB.prepare(
    `SELECT id FROM regions WHERE id = ? AND deleted_at IS NULL`,
  )
    .bind(report.region_id)
    .first<{ id: string }>();
  if (!region) {
    return error('not_found', 404);
  }

  const edit: RegionEdit = {};
  if (report.suggested_text !== null) {
    edit.original = report.suggested_text;
  }
  if (
    report.suggested_x !== null &&
    report.suggested_y !== null &&
    report.suggested_w !== null &&
    report.suggested_h !== null
  ) {
    const box = parseBoxInRange({
      x: report.suggested_x,
      y: report.suggested_y,
      width: report.suggested_w,
      height: report.suggested_h,
    });
    if (!box) {
      return error('invalid', 400);
    }
    edit.box = box;
  }
  if (edit.original === undefined && edit.box === undefined) {
    return error('invalid', 400);
  }

  const stamped = nowIso();
  const statements = regionEditStatements(
    env,
    report.region_id,
    edit,
    actor,
    stamped,
    OPEN_REPORT_GUARD,
    [report.id],
  );
  const results = await writeBatch(env, [
    statements.update,
    statements.audit,
    env.DB.prepare(
      `UPDATE reports
       SET status = 'applied', resolved_at = ?, resolved_by = ?
       WHERE id = ? AND status = 'open'`,
    ).bind(stamped, actor.id, report.id),
    auditStatement(
      env,
      actor.id,
      'apply_report',
      'report',
      report.id,
      stamped,
      `SELECT 1 FROM reports
       WHERE id = ? AND status = 'applied' AND resolved_by = ?`,
      [report.id, actor.id],
    ),
  ]);

  if ((results[0]?.meta.changes ?? 0) === 0) {
    const stillOpen = await env.DB.prepare(
      `SELECT status FROM reports WHERE id = ?`,
    )
      .bind(report.id)
      .first<{ status: string }>();
    if (stillOpen?.status !== 'open') {
      return error('report_closed', 409);
    }
    return error('not_found', 404);
  }
  return empty();
}

async function deleteReportTarget(
  env: Env,
  actor: SessionUser,
  report: {
    id: string;
    kind: string;
    candidate_id: string | null;
  },
): Promise<Response> {
  if (report.kind !== 'translation' || !report.candidate_id) {
    return error('invalid', 400);
  }

  const candidate = await env.DB.prepare(
    `SELECT c.id FROM candidates c
     JOIN regions r ON r.id = c.region_id
     WHERE c.id = ? AND c.deleted_at IS NULL AND r.deleted_at IS NULL`,
  )
    .bind(report.candidate_id)
    .first<{ id: string }>();
  if (!candidate) {
    return error('not_found', 404);
  }

  const openReports = await env.DB.prepare(
    `SELECT id FROM reports
     WHERE candidate_id = ? AND status = 'open'`,
  )
    .bind(report.candidate_id)
    .all<{ id: string }>();

  const stamped = nowIso();
  const statements = candidateDeleteStatements(
    env,
    report.candidate_id,
    actor,
    stamped,
    OPEN_REPORT_GUARD,
    [report.id],
  );
  const extra: D1PreparedStatement[] = [
    env.DB.prepare(
      `UPDATE reports
       SET status = 'resolved', resolved_at = ?, resolved_by = ?
       WHERE candidate_id = ? AND status = 'open'`,
    ).bind(stamped, actor.id, report.candidate_id),
  ];
  for (const open of openReports.results) {
    extra.push(
      auditStatement(
        env,
        actor.id,
        'resolve_report',
        'report',
        open.id,
        stamped,
        `SELECT 1 FROM reports
         WHERE id = ? AND status = 'resolved' AND resolved_by = ?`,
        [open.id, actor.id],
      ),
    );
  }

  const results = await writeBatch(env, [
    statements.update,
    statements.audit,
    ...extra,
  ]);
  if ((results[0]?.meta.changes ?? 0) === 0) {
    const stillOpen = await env.DB.prepare(
      `SELECT status FROM reports WHERE id = ?`,
    )
      .bind(report.id)
      .first<{ status: string }>();
    if (stillOpen?.status !== 'open') {
      return error('report_closed', 409);
    }
    return error('not_found', 404);
  }
  return empty();
}
