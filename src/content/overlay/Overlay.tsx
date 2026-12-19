import { useEffect, useRef, useState } from 'react';
import {
  DEFAULT_LANGUAGES,
  type LanguageCode,
  type VoteValue,
  type Votes,
} from '../../lib/storage';
import { pickCandidate } from '../../lib/translation';
import type { TranslationCandidate } from '../../lib/types';
import type { Rect } from '../geometry';
import { StudyPanel } from './StudyPanel';
import { Tooltip } from './Tooltip';
import { TranslationPanel } from './TranslationPanel';

export type OverlayUi = 'none' | 'translation' | 'study';

export type OverlayRegion = {
  id: string;
  box: Rect;
  original?: string;
};

export type OverlayProps = {
  regions: OverlayRegion[];
  debug: boolean;
  ui?: OverlayUi;
  languages?: readonly LanguageCode[];
  translations?: Record<string, TranslationCandidate[] | undefined>;
  votes?: Votes;
  openRegionId?: string | null;
  onHover?: (regionId: string | null) => void;
  onOpen?: (regionId: string) => void;
  onClose?: () => void;
  onVote?: (candidateId: string, value: VoteValue | null) => void;
};

export function Overlay({
  regions,
  debug,
  ui = 'none',
  languages = DEFAULT_LANGUAGES,
  translations = {},
  votes = {},
  openRegionId = null,
  onHover,
  onOpen,
  onClose,
  onVote,
}: OverlayProps) {
  const layerRef = useRef<HTMLDivElement>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const translationUi = ui === 'translation';
  const studyUi = ui === 'study';
  const interactive = translationUi || studyUi;

  const hovered = regions.find((region) => region.id === hoveredId);
  const opened = regions.find((region) => region.id === openRegionId);
  const hoveredCandidates = hoveredId ? translations[hoveredId] : undefined;
  const openedCandidates = openRegionId
    ? translations[openRegionId]
    : undefined;

  useEffect(() => {
    if (!openRegionId || !onClose) {
      return;
    }

    const close = onClose;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        close();
      }
    };

    const onPointerDown = (event: PointerEvent) => {
      const path = event.composedPath();
      const panel = layerRef.current?.querySelector('.pixiv-lingo-panel');
      if (panel && path.includes(panel)) {
        return;
      }
      close();
    };

    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('pointerdown', onPointerDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('pointerdown', onPointerDown);
    };
  }, [openRegionId, onClose]);

  const hoverRegion = (regionId: string | null) => {
    if (!translationUi) {
      return;
    }
    setHoveredId(regionId);
    onHover?.(regionId);
  };

  return (
    <div
      ref={layerRef}
      className="pixiv-lingo-layer"
      data-debug={debug ? 'true' : 'false'}
    >
      {regions.map((region) => (
        <div
          key={region.id}
          className={[
            'pixiv-lingo-region',
            debug ? 'is-debug' : '',
            interactive ? 'is-interactive' : '',
          ]
            .filter(Boolean)
            .join(' ')}
          data-region-id={region.id}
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
          onClick={() => {
            if (!interactive) {
              return;
            }
            onOpen?.(region.id);
          }}
        >
          {debug ? (
            <span className="pixiv-lingo-region-id">{region.id}</span>
          ) : null}
        </div>
      ))}
      {translationUi &&
      hovered &&
      hoveredCandidates &&
      openRegionId !== hovered.id ? (
        <Tooltip
          box={hovered.box}
          original={hovered.original ?? ''}
          text={pickCandidate(hoveredCandidates, languages)?.text ?? null}
        />
      ) : null}
      {translationUi && opened && openedCandidates && onClose && onVote ? (
        <TranslationPanel
          box={opened.box}
          original={opened.original ?? ''}
          languages={languages}
          candidates={openedCandidates}
          votes={votes}
          onClose={onClose}
          onVote={onVote}
        />
      ) : null}
      {studyUi && opened && openedCandidates && onClose ? (
        <StudyPanel
          key={opened.id}
          box={opened.box}
          original={opened.original ?? ''}
          languages={languages}
          candidates={openedCandidates}
          onClose={onClose}
        />
      ) : null}
    </div>
  );
}
