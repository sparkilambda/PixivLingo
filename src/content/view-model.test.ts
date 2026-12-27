import { describe, expect, it, vi } from 'vitest';
import { createContentState } from './state';
import { toOverlayProps, type OverlayHandlers } from './view-model';

const handlers: OverlayHandlers = {
  onHover: vi.fn(),
  onOpen: vi.fn(),
  onClose: vi.fn(),
  onVote: vi.fn(),
  onStartDraw: vi.fn(),
  onEditorChange: vi.fn(),
  onCancelDraw: vi.fn(),
  onAddTranslation: vi.fn(),
  onCancelSubmit: vi.fn(),
  onSubmit: vi.fn(),
  onSaveEdit: vi.fn(),
  onDeleteRegion: vi.fn(),
  onEditRegion: vi.fn(),
  onDeleteCandidate: vi.fn(),
  onOpenProfile: vi.fn(),
  onReportCandidate: vi.fn(),
  onSuggestEdit: vi.fn(),
  onSendSuggestion: vi.fn(),
  onOpenRequest: vi.fn(),
  onCancelRequest: vi.fn(),
  onSubmitRequest: vi.fn(),
};

describe('toOverlayProps', () => {
  it('maps Translation mode and an open region onto overlay props', () => {
    const props = toOverlayProps(
      {
        ...createContentState(),
        currentMode: 'translation',
        interaction: { kind: 'open', regionId: '111-r1' },
      },
      handlers,
    );

    expect(props.ui).toBe('translation');
    expect(props.openRegionId).toBe('111-r1');
    expect(props.drawing).toBe(false);
    expect(props.onClose).toBe(handlers.onClose);
  });
});
