import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { createPortal } from 'react-dom';
import {
  DEFAULT_LANGUAGES,
  type LanguageCode,
  type VoteValue,
  type Votes,
} from '../../lib/storage';
import { pickCandidate, pickPreview } from '../../lib/translation';
import type { Viewer } from '../../lib/permissions';
import type {
  ReportReason,
  TranslationCandidate,
  TranslationPreview,
} from '../../lib/types';
import {
  boxesDiffer,
  regionToPixels,
  type PageBox,
  type Rect,
} from '../geometry';
import type { RegionEditorDraft, RegionEditorTarget } from '../interaction';
import { AddRegionButton } from './AddRegionButton';
import { RequestButton } from './RequestButton';
import { RequestForm } from './RequestForm';
import {
  ensureRequestHost,
  getRequestHostSnapshot,
  removeRequestHost,
  requestHostButton,
  requestHostContains,
  subscribeRequestHost,
} from './request-host';
import { DrawLayer, type DrawnRegion } from './DrawLayer';
import { RegionEditorForm } from './RegionEditorForm';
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

export type OverlayDraft = {
  kind: 'translation';
  regionId: string;
};

export type OverlayEditor = {
  target: RegionEditorTarget;
  draft: RegionEditorDraft | null;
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
  artworkFrame?: Rect;
  artworkLike?: {
    element: HTMLButtonElement;
    color: string;
  };
  drawing?: boolean;
  editor?: OverlayEditor | null;
  draft?: OverlayDraft | null;
  submitError?: string | null;
  submitting?: boolean;
  viewer?: Viewer;
  onHover?: (regionId: string | null) => void;
  onOpen?: (regionId: string) => void;
  onClose?: () => void;
  onVote?: (candidateId: string, value: VoteValue | null) => void;
  onStartDraw?: () => void;
  onEditorChange?: (drawn: DrawnRegion) => void;
  onCancelDraw?: () => void;
  onAddTranslation?: (regionId: string) => void;
  onCancelSubmit?: () => void;
  onSubmit?: (values: SubmitFormValues) => void;
  onSaveEdit?: (original: string) => void;
  onDeleteRegion?: (regionId: string) => void;
  onEditRegion?: (regionId: string) => void;
  onDeleteCandidate?: (candidateId: string) => void;
  onOpenProfile?: (userId: string) => void;
  onReportCandidate?: (
    candidateId: string,
    reason: ReportReason,
    note: string,
  ) => void;
  onSuggestEdit?: (regionId: string) => void;
  onSendSuggestion?: (original: string, note: string) => void;
  requestLanguage?: LanguageCode;
  requestCount?: number;
  requestMine?: LanguageCode | null;
  requestFormOpen?: boolean;
  requestPending?: boolean;
  requestMessage?: string | null;
  onOpenRequest?: () => void;
  onCancelRequest?: () => void;
  onSubmitRequest?: (language: LanguageCode | null) => void;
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
  artworkLike,
  drawing = false,
  editor = null,
  draft = null,
  submitError = null,
  submitting = false,
  viewer,
  onHover,
  onOpen,
  onClose,
  onVote,
  onStartDraw,
  onEditorChange,
  onCancelDraw,
  onAddTranslation,
  onCancelSubmit,
  onSubmit,
  onSaveEdit,
  onDeleteRegion,
  onEditRegion,
  onDeleteCandidate,
  onOpenProfile,
  onReportCandidate,
  onSuggestEdit,
  onSendSuggestion,
  requestLanguage = 'en',
  requestCount = 0,
  requestMine = null,
  requestFormOpen = false,
  requestPending = false,
  requestMessage = null,
  onOpenRequest,
  onCancelRequest,
  onSubmitRequest,
}: OverlayProps) {
  const layerRef = useRef<HTMLDivElement>(null);
  const [layerNode, setLayerNode] = useState<HTMLDivElement | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [gestureActive, setGestureActive] = useState(false);
  const previousOpenId = useRef<string | null>(openRegionId);
  const translationUi = ui === 'translation';
  const studyUi = ui === 'study';
  const interactive = translationUi || studyUi;
  const defaultLanguage = languages[0] ?? 'en';
  const onCloseRef = useRef(onClose);
  const onCancelDrawRef = useRef(onCancelDraw);
  const onCancelSubmitRef = useRef(onCancelSubmit);
  const onCancelRequestRef = useRef(onCancelRequest);
  const editorOpen = drawing || editor !== null;
  const requestMount = useSyncExternalStore(
    subscribeRequestHost,
    getRequestHostSnapshot,
    getRequestHostSnapshot,
  );
  const requestPopupRef = useRef<HTMLDivElement>(null);
  const requestMessageRef = useRef<HTMLParagraphElement>(null);
  const likeElement = artworkLike?.element;
  const likeColor = artworkLike?.color;
  const showRequest =
    interactive &&
    pages.length > 0 &&
    Boolean(likeElement) &&
    Boolean(onOpenRequest);
  const likeBar =
    likeElement?.closest('section') ?? likeElement?.parentElement ?? null;
  const likeBarRect =
    likeBar instanceof HTMLElement ? likeBar.getBoundingClientRect() : null;
  const drawBlockers = likeBarRect
    ? [
        {
          x: likeBarRect.x,
          y: likeBarRect.y,
          width: likeBarRect.width,
          height: likeBarRect.height,
        },
      ]
    : [];

  useLayoutEffect(() => {
    return () => {
      removeRequestHost();
    };
  }, []);

  useLayoutEffect(() => {
    if (!showRequest || !likeElement || !likeColor) {
      removeRequestHost();
      return;
    }

    ensureRequestHost(likeElement, likeColor);
  }, [showRequest, likeElement, likeColor]);

  useLayoutEffect(() => {
    if (!requestFormOpen && !requestMessage) {
      return;
    }

    const place = () => {
      const button = requestHostButton();
      const popup = requestPopupRef.current ?? requestMessageRef.current;
      if (!button || !popup) {
        return;
      }
      const rect = button.getBoundingClientRect();
      popup.style.left = `${rect.x + Math.max(rect.width, 1)}px`;
      popup.style.top = `${rect.y}px`;
    };

    place();
    window.addEventListener('scroll', place, true);
    window.addEventListener('resize', place);
    return () => {
      window.removeEventListener('scroll', place, true);
      window.removeEventListener('resize', place);
    };
  }, [requestMount, requestFormOpen, requestMessage]);

  useEffect(() => {
    onCloseRef.current = onClose;
    onCancelDrawRef.current = onCancelDraw;
    onCancelSubmitRef.current = onCancelSubmit;
    onCancelRequestRef.current = onCancelRequest;
  }, [onClose, onCancelDraw, onCancelSubmit, onCancelRequest]);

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
  const editorPage =
    editor?.draft === null || editor?.draft === undefined
      ? undefined
      : pages.find((page) => page.pageIndex === editor.draft?.pageIndex);
  const editorBox =
    editor?.draft && editorPage
      ? regionToPixels(editor.draft.box, editorPage.box)
      : null;
  const existingTarget =
    editor?.target.kind === 'edit' || editor?.target.kind === 'suggest'
      ? editor.target
      : null;
  const editedRegion = existingTarget
    ? regions.find((region) => region.id === existingTarget.regionId)
    : undefined;
  const hiddenRegionId = existingTarget?.regionId ?? null;
  const editorMode =
    editor?.target.kind === 'suggest'
      ? 'suggest'
      : editor?.target.kind === 'edit'
        ? 'edit'
        : 'new';

  useEffect(() => {
    if (!openRegionId && !draft && !editorOpen && !requestFormOpen) {
      return;
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') {
        return;
      }
      if (editorOpen) {
        onCancelDrawRef.current?.();
        return;
      }
      if (requestFormOpen) {
        onCancelRequestRef.current?.();
        return;
      }
      if (draft) {
        onCancelSubmitRef.current?.();
        return;
      }
      onCloseRef.current?.();
    };

    const onPointerDown = (event: PointerEvent) => {
      if (editorOpen) {
        return;
      }
      const path = event.composedPath();
      const requestForm = layerRef.current?.querySelector(
        '.pixiv-lingo-request-form',
      );
      if (requestForm && path.includes(requestForm)) {
        return;
      }
      if (path.some((node) => requestHostContains(node))) {
        return;
      }
      if (requestFormOpen) {
        onCancelRequestRef.current?.();
        return;
      }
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
  }, [openRegionId, draft, editorOpen, requestFormOpen]);

  const previousFormOpen = useRef(requestFormOpen);
  useEffect(() => {
    const wasOpen = previousFormOpen.current;
    previousFormOpen.current = requestFormOpen;
    if (wasOpen && !requestFormOpen) {
      requestHostButton()?.focus();
    }
  }, [requestFormOpen]);

  useEffect(() => {
    const lastOpenId = previousOpenId.current;
    previousOpenId.current = openRegionId;
    if (openRegionId || draft || editorOpen || !lastOpenId) {
      return;
    }
    const region = layerRef.current?.querySelector(
      `[data-region-id="${lastOpenId}"]`,
    );
    if (region instanceof HTMLElement) {
      region.focus();
    }
  }, [openRegionId, draft, editorOpen]);

  const hoverRegion = useCallback(
    (regionId: string | null) => {
      if (!translationUi || editorOpen) {
        return;
      }
      setHoveredId(regionId);
      onHover?.(regionId);
    },
    [translationUi, editorOpen, onHover],
  );

  const openRegion = useCallback(
    (regionId: string) => {
      onOpen?.(regionId);
    },
    [onOpen],
  );

  return (
    <div
      ref={(node) => {
        layerRef.current = node;
        setLayerNode((current) => (current === node ? current : node));
      }}
      className="pixiv-lingo-layer"
      data-drawing={editorOpen ? 'true' : 'false'}
    >
      {regions.map((region) =>
        region.id === hiddenRegionId ? null : (
          <RegionHotspot
            key={region.id}
            region={region}
            interactive={interactive}
            drawing={editorOpen}
            outlined={interactive}
            onHover={hoverRegion}
            onOpen={openRegion}
          />
        ),
      )}
      {translationUi &&
      hovered &&
      hoveredText !== undefined &&
      openRegionId !== hovered.id &&
      !editorOpen &&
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
              ? () => {
                  onEditRegion(opened.id);
                }
              : undefined
          }
          onDeleteCandidate={onDeleteCandidate}
          onOpenProfile={onOpenProfile}
          onReportCandidate={onReportCandidate}
          onSuggestEdit={
            onSuggestEdit
              ? () => {
                  onSuggestEdit(opened.id);
                }
              : undefined
          }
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
        <div className="pixiv-lingo-add-region-anchor">
          <AddRegionButton
            drawing={editorOpen}
            onStart={onStartDraw}
            onCancel={onCancelDraw}
          />
        </div>
      ) : null}
      {showRequest && requestMount && onOpenRequest
        ? createPortal(
            <RequestButton
              language={requestLanguage}
              count={requestCount}
              requested={requestMine !== null}
              expanded={requestFormOpen}
              onBar
              onClick={onOpenRequest}
            />,
            requestMount.container,
          )
        : null}
      {showRequest && requestMount && requestMessage && !requestFormOpen ? (
        <p
          ref={requestMessageRef}
          className="pixiv-lingo-request-message"
          aria-live="polite"
        >
          {requestMessage}
        </p>
      ) : null}
      {showRequest &&
      requestMount &&
      requestFormOpen &&
      onSubmitRequest &&
      onCancelRequest ? (
        <div ref={requestPopupRef} className="pixiv-lingo-request-popup">
          <RequestForm
            defaultLanguage={requestLanguage}
            preferredLanguages={languages}
            mine={requestMine}
            error={requestMessage}
            submitting={requestPending}
            onSubmit={onSubmitRequest}
            onCancel={onCancelRequest}
          />
        </div>
      ) : null}
      {editorOpen && onEditorChange ? (
        <DrawLayer
          pages={pages}
          lockedPageIndex={
            editor?.target.kind === 'edit' || editor?.target.kind === 'suggest'
              ? editor.draft?.pageIndex
              : undefined
          }
          box={editor?.draft ?? null}
          blockers={drawBlockers}
          onChange={onEditorChange}
          onGestureChange={setGestureActive}
          handleRoot={layerNode}
        />
      ) : null}
      {editor?.draft && editorBox && onCancelDraw ? (
        <RegionEditorForm
          box={editorBox}
          mode={editorMode}
          initialOriginal={editedRegion?.original ?? ''}
          changed={
            existingTarget && editedRegion
              ? boxesDiffer(editorBox, editedRegion.box)
              : true
          }
          hidden={gestureActive}
          error={submitError}
          submitting={submitting}
          onSubmit={(original, note) => {
            if (editor.target.kind === 'suggest') {
              onSendSuggestion?.(original, note ?? '');
              return;
            }
            if (editor.target.kind === 'edit') {
              onSaveEdit?.(original);
              return;
            }
            onSubmit?.({
              original,
              language: defaultLanguage,
              text: '',
            });
          }}
          onCancel={onCancelDraw}
        />
      ) : null}
    </div>
  );
}
