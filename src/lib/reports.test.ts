import { describe, expect, it } from 'vitest';
import {
  parseModerationLogPage,
  parseReportDraft,
  parseReportPage,
} from './reports';

describe('report parsers', () => {
  it('parses a translation report draft and rejects an empty region edit', () => {
    expect(
      parseReportDraft({
        kind: 'translation',
        candidateId: '111-c-en',
        reason: 'wrong',
        note: 'off',
      }),
    ).toEqual({
      kind: 'translation',
      candidateId: '111-c-en',
      reason: 'wrong',
      note: 'off',
    });
    expect(
      parseReportDraft({ kind: 'region_edit', regionId: '111-r1' }),
    ).toBeNull();
    expect(
      parseReportDraft({
        kind: 'translation',
        candidateId: '111-c-en',
        reason: 'machine',
      }),
    ).toBeNull();
  });

  it('parses a report page and a moderation log page', () => {
    expect(
      parseReportPage({
        reports: [
          {
            id: 'report-1',
            kind: 'region_edit',
            reason: null,
            note: null,
            createdAt: '2026-12-20T00:00:00.000Z',
            reporter: { id: 'user-1', name: 'reader' },
            region: {
              id: '111-r1',
              illustId: '111',
              pageIndex: 0,
              original: 'こんにちは',
              box: { x: 0.1, y: 0.1, width: 0.2, height: 0.1 },
              deleted: false,
              author: null,
            },
            candidate: null,
            suggestedText: 'こんばんは',
            suggestedBox: { x: 0.2, y: 0.2, width: 0.2, height: 0.1 },
          },
        ],
        nextCursor: null,
      }),
    ).toEqual(
      expect.objectContaining({
        nextCursor: null,
      }),
    );

    expect(
      parseModerationLogPage({
        entries: [
          {
            id: 'action-1',
            action: 'edit_region',
            targetType: 'region',
            targetId: '111-r1',
            until: null,
            createdAt: '2026-12-20T00:00:00.000Z',
            actor: { id: 'user-mod', name: 'mod' },
            illustId: '111',
            reportKind: null,
            targetName: null,
          },
        ],
        nextCursor: null,
      }),
    ).toEqual(
      expect.objectContaining({
        nextCursor: null,
      }),
    );
  });
});
