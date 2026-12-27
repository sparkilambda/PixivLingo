import { describe, expect, it } from 'vitest';
import {
  isDrawing,
  openRegionId,
  overlayDraft,
  overlayEditor,
} from './interaction';

const draft = {
  pageIndex: 0,
  box: { x: 0.1, y: 0.1, width: 0.2, height: 0.2 },
};

describe('overlay interaction helpers', () => {
  it('treats the region editor as drawing', () => {
    expect(
      isDrawing({
        kind: 'region-editor',
        target: { kind: 'new' },
        draft: null,
      }),
    ).toBe(true);
    expect(isDrawing({ kind: 'open', regionId: '111-r1' })).toBe(false);
  });

  it('returns a new-region draft only after a box exists', () => {
    expect(
      overlayDraft({
        kind: 'region-editor',
        target: { kind: 'new' },
        draft: null,
      }),
    ).toBeNull();
    expect(
      overlayDraft({
        kind: 'region-editor',
        target: { kind: 'new' },
        draft,
      }),
    ).toEqual({ kind: 'region', pageIndex: 0, box: draft.box });
    expect(
      overlayDraft({
        kind: 'region-editor',
        target: { kind: 'edit', regionId: '111-r1' },
        draft,
      }),
    ).toBeNull();
    expect(
      overlayDraft({
        kind: 'region-editor',
        target: { kind: 'suggest', regionId: '111-r1' },
        draft,
      }),
    ).toBeNull();
  });

  it('keeps the open region id off the editor', () => {
    expect(openRegionId({ kind: 'open', regionId: '111-r1' })).toBe('111-r1');
    expect(
      openRegionId({
        kind: 'region-editor',
        target: { kind: 'edit', regionId: '111-r1' },
        draft,
      }),
    ).toBeNull();
    expect(
      overlayEditor({
        kind: 'region-editor',
        target: { kind: 'edit', regionId: '111-r1' },
        draft,
      }),
    ).toEqual({
      target: { kind: 'edit', regionId: '111-r1' },
      draft,
    });
  });
});
