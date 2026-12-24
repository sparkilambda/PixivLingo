import { useCallback, useEffect, useRef, useState } from 'react';
import {
  DEFAULT_LANGUAGES,
  type LanguageCode,
  type VoteValue,
  type Votes,
} from '../../lib/storage';
import { pickCandidate, pickPreview } from '../../lib/translation';
import type { Viewer } from '../../lib/permissions';
import type {
  NormalizedBox,
  TranslationCandidate,
  TranslationPreview,
} from '../../lib/types';
import { regionToPixels, type PageBox, type Rect } from '../geometry';
import { AddRegionButton } from './AddRegionButton';
import { DrawLayer, type DrawnRegion } from './DrawLayer';
import { RegionHotspot } from './RegionHotspot';
import { StudyPanel } from './StudyPanel';
import { SubmitForm, type SubmitFormValues } from './SubmitForm';
import { Tooltip } from './Tooltip';
import { TranslationPanel, type PanelMessage } from './TranslationPanel';

export type OverlayUi = 'none' | 'translation' | 'study';

export type OverlayRegion = {
  id: string;
  box: Rect;
  original?: string;
  authorId?: string | null;
  previews?: TranslationPreview[];
};

export type OverlayDraft =
  | {
      kind: 'region';
      pageIndex: number;
      box: NormalizedBox;
    }
  | {
      kind: 'translation';
      regionId: string;
    };

export type OverlayProps = {
  regions: OverlayRegion[];
  ui?: OverlayUi;
  languages?: readonly LanguageCode[];
  translations?: Record<string, TranslationCandidate[] | undefined>;
  votes?: Votes;
  lockedCandidateIds?: readonly string[];
  panelMessage?: PanelMessage | null;
  openRegionId?: string | null;
  pages?: readonly PageBox[];
  drawing?: boolean;
  draft?: OverlayDraft | null;
  submitError?: string | null;
  submitting?: boolean;
  viewer?: Viewer;
  onHover?: (regionId: string | null) => void;
  onOpen?: (regionId: string) => void;
  onClose?: () => void;
  onVote?: (candidateId: string, value: VoteValue | null) => void;
  onStartDraw?: () => void;
  onDrawn?: (drawn: DrawnRegion) => void;
  onCancelDraw?: () => void;
  onAddTranslation?: (regionId: string) => void;
  onCancelSubmit?: () => void;
  onSubmit?: (values: SubmitFormValues) => void;
  onDeleteRegion?: (regionId: string) => void;
  onEditRegion?: (regionId: string, original: string) => void;
  onDeleteCandidate?: (candidateId: string) => void;
  onOpenProfile?: (userId: string) => void;
};

export function Overlay({
  regions,
  ui = 'none',
  languages = DEFAULT_LANGUAGES,
  translations = {},
  votes = {},
  lockedCandidateIds = [],
  panelMessage = null,
  openRegionId = null,
  pages = [],
  drawing = false,
  draft = null,
  submitError = null,
  submitting = false,
  viewer,
  onHover,
  onOpen,
  onClose,
  onVote,
  onStartDraw,
  onDrawn,
  onCancelDraw,
  onAddTranslation,
  onCancelSubmit,
  onSubmit,
  onDeleteRegion,
  onEditRegion,
  onDeleteCandidate,
  onOpenProfile,
}: OverlayProps) {
  const layerRef = useRef<HTMLDivElement>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const previousOpenId = useRef<string | null>(openRegionId);
  const translationUi = ui === 'translation';
  const studyUi = ui === 'study';
  const interactive = translationUi || studyUi;
  const defaultLanguage = languages[0] ?? 'en';
  const onCloseRef = useRef(onClose);
  const onCancelDrawRef = useRef(onCancelDraw);
  const onCancelSubmitRef = useRef(onCancelSubmit);

  useEffect(() => {
    onCloseRef.current = onClose;
    onCancelDrawRef.current = onCancelDraw;
    onCancelSubmitRef.current = onCancelSubmit;
  }, [onClose, onCancelDraw, onCancelSubmit]);

  const hovered = regions.find((region) => region.id === hoveredId);
  const opened = regions.find((region) => region.id === openRegionId);
  const hoveredCandidates = hoveredId ? translations[hoveredId] : undefined;
  const hoveredPreviewText =
    hovered?.previews === undefined
      ? undefined
      : (pickPreview(hovered.previews, languages)?.text ?? null);
  const hoveredText = hoveredCandidates
    ? (pickCandidate(hoveredCandidates, languages)?.text ?? null)
    : hoveredPreviewText;
  const openedCandidates = openRegionId
    ? translations[openRegionId]
    : undefined;
  const addingTranslation = draft?.kind === 'translation';
  const addingRegion = draft?.kind === 'region';
  const pendingPage =
    draft?.kind === 'region'
      ? pages.find((page) => page.pageIndex === draft.pageIndex)
      : undefined;
  const pendingBox =
    draft?.kind === 'region' && pendingPage
      ? regionToPixels(draft.box, pendingPage.box)
      : null;

  useEffect(() => {
    if (!openRegionId && !draft && !drawing) {
      return;
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') {
        return;
      }
      if (drawing) {
        onCancelDrawRef.current?.();
        return;
      }
      if (draft) {
        onCancelSubmitRef.current?.();
        return;
      }
      onCloseRef.current?.();
    };

    const onPointerDown = (event: PointerEvent) => {
      if (drawing) {
        return;
      }
      const path = event.composedPath();
      const panel = layerRef.current?.querySelector('.pixiv-lingo-panel');
      if (panel && path.includes(panel)) {
        return;
      }
      if (draft) {
        onCancelSubmitRef.current?.();
        return;
      }
      if (openRegionId) {
        onCloseRef.current?.();
      }
    };

    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('pointerdown', onPointerDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('pointerdown', onPointerDown);
    };
  }, [openRegionId, draft, drawing]);

  useEffect(() => {
    const lastOpenId = previousOpenId.current;
    previousOpenId.current = openRegionId;
    if (openRegionId || draft || drawing || !lastOpenId) {
      return;
    }
    const region = layerRef.current?.querySelector(
      `[data-region-id="${lastOpenId}"]`,
    );
    if (region instanceof HTMLElement) {
      region.focus();
    }
  }, [openRegionId, draft, drawing]);

  const hoverRegion = useCallback(
    (regionId: string | null) => {
      if (!translationUi || drawing) {
        return;
      }
      setHoveredId(regionId);
      onHover?.(regionId);
    },
    [translationUi, drawing, onHover],
  );

  const openRegion = useCallback(
    (regionId: string) => {
      onOpen?.(regionId);
    },
    [onOpen],
  );

  return (
    <div
      ref={layerRef}
      className="pixiv-lingo-layer"
      data-drawing={drawing ? 'true' : 'false'}
    >
      {regions.map((region) => (
        <RegionHotspot
          key={region.id}
          region={region}
          interactive={interactive}
          drawing={drawing}
          outlined={interactive}
          onHover={hoverRegion}
          onOpen={openRegion}
        />
      ))}
      {translationUi &&
      hovered &&
      hoveredText !== undefined &&
      openRegionId !== hovered.id &&
      !drawing &&
      !draft ? (
        <Tooltip
          box={hovered.box}
          original={hovered.original ?? ''}
          text={hoveredText}
        />
      ) : null}
      {translationUi &&
      opened &&
      openedCandidates &&
      onClose &&
      onVote &&
      !addingTranslation ? (
        <TranslationPanel
          key={opened.id}
          box={opened.box}
          original={opened.original ?? ''}
          region={{ id: opened.id, authorId: opened.authorId }}
          languages={languages}
          candidates={openedCandidates}
          votes={votes}
          viewer={viewer}
          lockedCandidateIds={lockedCandidateIds}
          panelMessage={panelMessage}
          onClose={onClose}
          onVote={onVote}
          onAddTranslation={
            onAddTranslation
              ? () => {
                  onAddTranslation(opened.id);
                }
              : undefined
          }
          onDeleteRegion={
            onDeleteRegion
              ? () => {
                  onDeleteRegion(opened.id);
                }
              : undefined
          }
          onEditRegion={
            onEditRegion
              ? (original) => {
                  onEditRegion(opened.id, original);
                }
              : undefined
          }
          onDeleteCandidate={onDeleteCandidate}
          onOpenProfile={onOpenProfile}
        />
      ) : null}
      {studyUi &&
      opened &&
      openedCandidates &&
      onClose &&
      !addingTranslation ? (
        <StudyPanel
          key={opened.id}
          box={opened.box}
          original={opened.original ?? ''}
          languages={languages}
          candidates={openedCandidates}
          onClose={onClose}
          onAddTranslation={
            onAddTranslation
              ? () => {
                  onAddTranslation(opened.id);
                }
              : undefined
          }
        />
      ) : null}
      {pendingBox ? (
        <div
          className="pixiv-lingo-region is-pending pixiv-lingo-pending-region"
          data-pending-region="true"
          style={{
            left: pendingBox.x,
            top: pendingBox.y,
            width: pendingBox.width,
            height: pendingBox.height,
          }}
        />
      ) : null}
      {addingRegion && pendingBox && onSubmit && onCancelSubmit ? (
        <SubmitForm
          kind="region"
          box={pendingBox}
          defaultLanguage={defaultLanguage}
          preferredLanguages={languages}
          error={submitError}
          submitting={submitting}
          onSubmit={onSubmit}
          onCancel={onCancelSubmit}
        />
      ) : null}
      {addingTranslation && opened && onSubmit && onCancelSubmit ? (
        <SubmitForm
          kind="translation"
          box={opened.box}
          defaultLanguage={defaultLanguage}
          preferredLanguages={languages}
          error={submitError}
          submitting={submitting}
          onSubmit={onSubmit}
          onCancel={onCancelSubmit}
        />
      ) : null}
      {interactive && pages.length > 0 && onStartDraw && onCancelDraw ? (
        <AddRegionButton
          drawing={drawing}
          onStart={onStartDraw}
          onCancel={onCancelDraw}
        />
      ) : null}
      {drawing && onDrawn ? (
        <DrawLayer pages={pages} onDrawn={onDrawn} />
      ) : null}
    </div>
  );
}
