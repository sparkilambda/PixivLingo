import { useEffect, useRef, useState } from 'react';
import {
  DEFAULT_LANGUAGES,
  type LanguageCode,
  type VoteValue,
  type Votes,
} from '../../lib/storage';
import { pickCandidate } from '../../lib/translation';
import type { Viewer } from '../../lib/permissions';
import type {
  NormalizedBox,
  RestrictionKind,
  TranslationCandidate,
} from '../../lib/types';
import { regionToPixels, type PageBox, type Rect } from '../geometry';
import { AddRegionButton } from './AddRegionButton';
import { DrawLayer, type DrawnRegion } from './DrawLayer';
import { StudyPanel } from './StudyPanel';
import { SubmitForm, type SubmitFormValues } from './SubmitForm';
import { Tooltip } from './Tooltip';
import { TranslationPanel } from './TranslationPanel';

export type OverlayUi = 'none' | 'translation' | 'study';

export type OverlayRegion = {
  id: string;
  box: Rect;
  original?: string;
  authorId?: string | null;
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
  voteError?: string | null;
  voteNotice?: string | null;
  openRegionId?: string | null;
  pages?: readonly PageBox[];
  drawing?: boolean;
  draft?: OverlayDraft | null;
  submitError?: string | null;
  submitting?: boolean;
  viewer?: Viewer;
  moderationError?: string | null;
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
  onDeleteCandidate?: (candidateId: string) => void;
  onRestrictUser?: (userId: string, kind: RestrictionKind | null) => void;
};

export function Overlay({
  regions,
  ui = 'none',
  languages = DEFAULT_LANGUAGES,
  translations = {},
  votes = {},
  lockedCandidateIds = [],
  voteError = null,
  voteNotice = null,
  openRegionId = null,
  pages = [],
  drawing = false,
  draft = null,
  submitError = null,
  submitting = false,
  viewer,
  moderationError = null,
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
  onDeleteCandidate,
  onRestrictUser,
}: OverlayProps) {
  const layerRef = useRef<HTMLDivElement>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const translationUi = ui === 'translation';
  const studyUi = ui === 'study';
  const interactive = translationUi || studyUi;
  const defaultLanguage = languages[0] ?? 'en';

  const hovered = regions.find((region) => region.id === hoveredId);
  const opened = regions.find((region) => region.id === openRegionId);
  const hoveredCandidates = hoveredId ? translations[hoveredId] : undefined;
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
    if (
      (!openRegionId && !draft && !drawing) ||
      (!onClose && !onCancelDraw && !onCancelSubmit)
    ) {
      return;
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') {
        return;
      }
      if (drawing) {
        onCancelDraw?.();
        return;
      }
      if (draft) {
        onCancelSubmit?.();
        return;
      }
      onClose?.();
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
        onCancelSubmit?.();
        return;
      }
      if (openRegionId) {
        onClose?.();
      }
    };

    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('pointerdown', onPointerDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('pointerdown', onPointerDown);
    };
  }, [openRegionId, draft, drawing, onClose, onCancelDraw, onCancelSubmit]);

  const hoverRegion = (regionId: string | null) => {
    if (!translationUi || drawing) {
      return;
    }
    setHoveredId(regionId);
    onHover?.(regionId);
  };

  return (
    <div
      ref={layerRef}
      className="pixiv-lingo-layer"
      data-drawing={drawing ? 'true' : 'false'}
    >
      {regions.map((region) => {
        const reachable = interactive && !drawing;
        return (
          <div
            key={region.id}
            className={[
              'pixiv-lingo-region',
              interactive ? 'is-outlined' : '',
              drawing ? 'is-drawing' : '',
              reachable ? 'is-interactive' : '',
            ]
              .filter(Boolean)
              .join(' ')}
            data-region-id={region.id}
            role={reachable ? 'button' : undefined}
            tabIndex={reachable ? 0 : undefined}
            aria-label={
              reachable
                ? region.original
                  ? `Text region: ${region.original}`
                  : 'Text region'
                : undefined
            }
            style={{
              left: region.box.x,
              top: region.box.y,
              width: region.box.width,
              height: region.box.height,
            }}
            onMouseEnter={() => {
              hoverRegion(region.id);
            }}
            onMouseLeave={() => {
              hoverRegion(null);
            }}
            onFocus={() => {
              hoverRegion(region.id);
            }}
            onBlur={() => {
              hoverRegion(null);
            }}
            onClick={() => {
              if (!reachable) {
                return;
              }
              onOpen?.(region.id);
            }}
            onKeyDown={(event) => {
              if (!reachable) {
                return;
              }
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                onOpen?.(region.id);
              }
            }}
          />
        );
      })}
      {translationUi &&
      hovered &&
      hoveredCandidates &&
      openRegionId !== hovered.id &&
      !drawing &&
      !draft ? (
        <Tooltip
          box={hovered.box}
          original={hovered.original ?? ''}
          text={pickCandidate(hoveredCandidates, languages)?.text ?? null}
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
          voteError={voteError}
          voteNotice={voteNotice}
          moderationError={moderationError}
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
          onDeleteCandidate={onDeleteCandidate}
          onRestrictUser={onRestrictUser}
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
