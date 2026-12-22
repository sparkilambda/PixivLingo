import type { DrawnRegion } from './overlay/DrawLayer';

export type OverlayInteraction =
  | { kind: 'idle' }
  | { kind: 'open'; regionId: string }
  | { kind: 'drawing' }
  | { kind: 'region-draft'; drawn: DrawnRegion }
  | { kind: 'translation-draft'; regionId: string };

export const IDLE_INTERACTION: OverlayInteraction = { kind: 'idle' };

export function openRegionId(interaction: OverlayInteraction): string | null {
  if (interaction.kind === 'open' || interaction.kind === 'translation-draft') {
    return interaction.regionId;
  }
  return null;
}

export function isDrawing(interaction: OverlayInteraction): boolean {
  return interaction.kind === 'drawing';
}

export function overlayDraft(
  interaction: OverlayInteraction,
):
  | { kind: 'region'; pageIndex: number; box: DrawnRegion['box'] }
  | { kind: 'translation'; regionId: string }
  | null {
  if (interaction.kind === 'region-draft') {
    return {
      kind: 'region',
      pageIndex: interaction.drawn.pageIndex,
      box: interaction.drawn.box,
    };
  }
  if (interaction.kind === 'translation-draft') {
    return { kind: 'translation', regionId: interaction.regionId };
  }
  return null;
}
