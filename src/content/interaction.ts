import type { NormalizedBox } from '../lib/types';

export type RegionEditorTarget =
  | { kind: 'new' }
  | { kind: 'edit'; regionId: string }
  | { kind: 'suggest'; regionId: string };

export type RegionEditorDraft = {
  pageIndex: number;
  box: NormalizedBox;
};

export type OverlayInteraction =
  | { kind: 'idle' }
  | { kind: 'open'; regionId: string }
  | {
      kind: 'region-editor';
      target: RegionEditorTarget;
      draft: RegionEditorDraft | null;
    }
  | { kind: 'translation-draft'; regionId: string };

export const IDLE_INTERACTION: OverlayInteraction = { kind: 'idle' };

export function openRegionId(interaction: OverlayInteraction): string | null {
  if (interaction.kind === 'open' || interaction.kind === 'translation-draft') {
    return interaction.regionId;
  }
  return null;
}

export function isDrawing(interaction: OverlayInteraction): boolean {
  return interaction.kind === 'region-editor';
}

export function overlayEditor(interaction: OverlayInteraction): {
  target: RegionEditorTarget;
  draft: RegionEditorDraft | null;
} | null {
  if (interaction.kind !== 'region-editor') {
    return null;
  }
  return { target: interaction.target, draft: interaction.draft };
}

export function overlayDraft(
  interaction: OverlayInteraction,
):
  | { kind: 'region'; pageIndex: number; box: NormalizedBox }
  | { kind: 'translation'; regionId: string }
  | null {
  if (
    interaction.kind === 'region-editor' &&
    interaction.target.kind === 'new' &&
    interaction.draft
  ) {
    return {
      kind: 'region',
      pageIndex: interaction.draft.pageIndex,
      box: interaction.draft.box,
    };
  }
  if (interaction.kind === 'translation-draft') {
    return { kind: 'translation', regionId: interaction.regionId };
  }
  return null;
}
