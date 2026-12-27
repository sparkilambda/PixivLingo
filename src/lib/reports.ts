import { isRecord, oneOf, parseBoxInRange, parseNormalizedBox } from './guards';
import {
  MODERATION_ACTIONS,
  MODERATION_TARGETS,
  REPORT_ACTIONS,
  REPORT_KINDS,
  REPORT_REASONS,
  type ModerationLogEntry,
  type ModerationLogPage,
  type Report,
  type ReportAction,
  type ReportCandidate,
  type ReportDraft,
  type ReportKind,
  type ReportPage,
  type ReportPerson,
  type ReportReason,
  type ReportRegion,
} from './types';

export function parseReportReason(value: unknown): ReportReason | null {
  return oneOf(REPORT_REASONS, value) ? value : null;
}

export function parseReportKind(value: unknown): ReportKind | null {
  return oneOf(REPORT_KINDS, value) ? value : null;
}

export function parseReportAction(value: unknown): ReportAction | null {
  return oneOf(REPORT_ACTIONS, value) ? value : null;
}

function parsePerson(value: unknown): ReportPerson | null {
  if (
    !isRecord(value) ||
    typeof value.id !== 'string' ||
    typeof value.name !== 'string'
  ) {
    return null;
  }
  return { id: value.id, name: value.name };
}

function parseReportRegion(value: unknown): ReportRegion | null {
  if (!isRecord(value)) {
    return null;
  }
  const box = parseNormalizedBox(value.box);
  if (
    typeof value.id !== 'string' ||
    typeof value.illustId !== 'string' ||
    typeof value.pageIndex !== 'number' ||
    !Number.isInteger(value.pageIndex) ||
    value.pageIndex < 0 ||
    typeof value.original !== 'string' ||
    !box ||
    typeof value.deleted !== 'boolean' ||
    (value.author !== null && parsePerson(value.author) === null)
  ) {
    return null;
  }
  return {
    id: value.id,
    illustId: value.illustId,
    pageIndex: value.pageIndex,
    original: value.original,
    box,
    deleted: value.deleted,
    author: value.author === null ? null : parsePerson(value.author),
  };
}

function parseReportCandidate(value: unknown): ReportCandidate | null {
  if (!isRecord(value)) {
    return null;
  }
  const author = parsePerson(value.author);
  if (
    typeof value.id !== 'string' ||
    typeof value.language !== 'string' ||
    typeof value.text !== 'string' ||
    typeof value.deleted !== 'boolean' ||
    !author
  ) {
    return null;
  }
  return {
    id: value.id,
    language: value.language,
    text: value.text,
    deleted: value.deleted,
    author,
  };
}

export function parseReport(value: unknown): Report | null {
  if (!isRecord(value)) {
    return null;
  }
  const kind = parseReportKind(value.kind);
  const reporter = parsePerson(value.reporter);
  const region = parseReportRegion(value.region);
  if (
    typeof value.id !== 'string' ||
    !kind ||
    !reporter ||
    !region ||
    typeof value.createdAt !== 'string' ||
    (value.note !== null && typeof value.note !== 'string') ||
    (value.suggestedText !== null && typeof value.suggestedText !== 'string')
  ) {
    return null;
  }

  const reason = value.reason === null ? null : parseReportReason(value.reason);
  if (kind === 'translation' && !reason) {
    return null;
  }

  const candidate =
    value.candidate === null ? null : parseReportCandidate(value.candidate);
  if (kind === 'translation' && !candidate) {
    return null;
  }

  const suggestedBox =
    value.suggestedBox === null ? null : parseBoxInRange(value.suggestedBox);
  if (value.suggestedBox !== null && !suggestedBox) {
    return null;
  }

  return {
    id: value.id,
    kind,
    reason: kind === 'translation' ? reason : null,
    note: value.note,
    createdAt: value.createdAt,
    reporter,
    region,
    candidate: kind === 'translation' ? candidate : null,
    suggestedText: value.suggestedText,
    suggestedBox,
  };
}

export function parseReportPage(value: unknown): ReportPage | null {
  if (!isRecord(value) || !Array.isArray(value.reports)) {
    return null;
  }
  if (value.nextCursor !== null && typeof value.nextCursor !== 'string') {
    return null;
  }
  const reports: Report[] = [];
  for (const entry of value.reports) {
    const report = parseReport(entry);
    if (!report) {
      return null;
    }
    reports.push(report);
  }
  return { reports, nextCursor: value.nextCursor };
}

function parseLogEntry(value: unknown): ModerationLogEntry | null {
  if (!isRecord(value)) {
    return null;
  }
  const actor = parsePerson(value.actor);
  if (
    typeof value.id !== 'string' ||
    !oneOf(MODERATION_ACTIONS, value.action) ||
    !oneOf(MODERATION_TARGETS, value.targetType) ||
    typeof value.targetId !== 'string' ||
    (value.until !== null && typeof value.until !== 'string') ||
    typeof value.createdAt !== 'string' ||
    !actor ||
    (value.illustId !== null && typeof value.illustId !== 'string') ||
    (value.targetName !== null && typeof value.targetName !== 'string')
  ) {
    return null;
  }
  const reportKind =
    value.reportKind === null ? null : parseReportKind(value.reportKind);
  if (value.reportKind !== null && !reportKind) {
    return null;
  }
  return {
    id: value.id,
    action: value.action,
    targetType: value.targetType,
    targetId: value.targetId,
    until: value.until,
    createdAt: value.createdAt,
    actor,
    illustId: value.illustId,
    reportKind,
    targetName: value.targetName,
  };
}

export function parseModerationLogPage(
  value: unknown,
): ModerationLogPage | null {
  if (!isRecord(value) || !Array.isArray(value.entries)) {
    return null;
  }
  if (value.nextCursor !== null && typeof value.nextCursor !== 'string') {
    return null;
  }
  const entries: ModerationLogEntry[] = [];
  for (const entry of value.entries) {
    const parsed = parseLogEntry(entry);
    if (!parsed) {
      return null;
    }
    entries.push(parsed);
  }
  return { entries, nextCursor: value.nextCursor };
}

export function parseReportDraft(value: unknown): ReportDraft | null {
  if (!isRecord(value) || typeof value.kind !== 'string') {
    return null;
  }
  if (
    value.note !== undefined &&
    value.note !== null &&
    typeof value.note !== 'string'
  ) {
    return null;
  }
  const note =
    typeof value.note === 'string' && value.note.trim().length > 0
      ? value.note
      : undefined;

  if (value.kind === 'translation') {
    const reason = parseReportReason(value.reason);
    if (typeof value.candidateId !== 'string' || !reason) {
      return null;
    }
    return {
      kind: 'translation',
      candidateId: value.candidateId,
      reason,
      ...(note ? { note } : {}),
    };
  }

  if (value.kind === 'region_edit') {
    if (typeof value.regionId !== 'string') {
      return null;
    }
    const hasOriginal = 'original' in value;
    const hasBox = 'box' in value;
    if (!hasOriginal && !hasBox) {
      return null;
    }
    if (hasOriginal && typeof value.original !== 'string') {
      return null;
    }
    const box = hasBox ? parseBoxInRange(value.box) : undefined;
    if (hasBox && !box) {
      return null;
    }
    return {
      kind: 'region_edit',
      regionId: value.regionId,
      ...(hasOriginal && typeof value.original === 'string'
        ? { original: value.original }
        : {}),
      ...(box ? { box } : {}),
      ...(note ? { note } : {}),
    };
  }

  return null;
}
