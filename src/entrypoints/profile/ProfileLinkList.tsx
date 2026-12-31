import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from 'react';
import { createPortal } from 'react-dom';
import { profileLinkLabel } from '../../lib/profile-links';
import type { ProfileLink } from '../../lib/types';

const DRAG_SHIFT_X = 8;

type DragState = {
  url: string;
  pointerId: number;
  offsetY: number;
  y: number;
  width: number;
  height: number;
  listLeft: number;
  listTop: number;
  listBottom: number;
};

function moveItem<T>(items: readonly T[], from: number, to: number): T[] {
  if (from === to || from < 0 || to < 0 || from >= items.length) {
    return [...items];
  }
  const next = [...items];
  const [removed] = next.splice(from, 1);
  if (removed === undefined) {
    return [...items];
  }
  next.splice(to, 0, removed);
  return next;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function DragHandleIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 16 16"
      className="h-4 w-4"
      fill="currentColor"
    >
      <rect x="2" y="5" width="12" height="1.75" rx="0.875" />
      <rect x="2" y="9.25" width="12" height="1.75" rx="0.875" />
    </svg>
  );
}

function dragLabel(link: ProfileLink, links: readonly ProfileLink[]): string {
  const label = profileLinkLabel(link);
  const duplicates = links.filter(
    (item) => profileLinkLabel(item) === label,
  ).length;
  if (duplicates > 1) {
    return `Drag ${label} ${link.url}`;
  }
  return `Drag ${label}`;
}

function LinkRow({
  link,
  links,
  index,
  dragging,
  onRemove,
  onPointerDown,
  onKeyDown,
}: {
  link: ProfileLink;
  links: readonly ProfileLink[];
  index: number;
  dragging: boolean;
  onRemove: () => void;
  onPointerDown: (event: PointerEvent<HTMLButtonElement>) => void;
  onKeyDown: (event: KeyboardEvent<HTMLButtonElement>) => void;
}) {
  const label = profileLinkLabel(link);
  return (
    <li
      data-profile-link-row=""
      data-profile-link-index={index}
      className={`flex min-w-0 items-center gap-2 rounded-popyomi-sm border border-popyomi-border bg-popyomi-surface-raised px-2 py-1 text-sm ${
        dragging ? 'opacity-40' : ''
      }`}
    >
      <button
        type="button"
        className="popyomi-button popyomi-button-ghost popyomi-button-icon shrink-0 cursor-grab touch-none text-popyomi-text-muted"
        aria-label={dragLabel(link, links)}
        onPointerDown={onPointerDown}
        onKeyDown={onKeyDown}
      >
        <DragHandleIcon />
      </button>
      <span className="min-w-0 flex-1 overflow-hidden">
        <span className="block truncate text-popyomi-text">{label}</span>
        <span className="block truncate text-xs text-popyomi-text-muted">
          {link.url}
        </span>
      </span>
      <button
        type="button"
        className="popyomi-button popyomi-button-danger shrink-0"
        onClick={onRemove}
      >
        Remove
      </button>
    </li>
  );
}

export function ProfileLinkList({
  links,
  onChange,
}: {
  links: ProfileLink[];
  onChange: (links: ProfileLink[]) => void;
}) {
  const [drag, setDrag] = useState<DragState | null>(null);
  const [preview, setPreview] = useState<ProfileLink[] | null>(null);
  const linksRef = useRef(links);
  const previewRef = useRef<ProfileLink[] | null>(null);
  const onChangeRef = useRef(onChange);
  const dragRef = useRef<DragState | null>(null);
  const shownLinks = preview ?? links;
  const listRef = useRef<HTMLUListElement>(null);

  useEffect(() => {
    linksRef.current = preview ?? links;
  }, [links, preview]);

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  const moveLink = (index: number, offset: number) => {
    const target = index + offset;
    if (target < 0 || target >= shownLinks.length) {
      return;
    }
    onChange(moveItem(shownLinks, index, target));
  };

  useEffect(() => {
    const rowIndexFromPoint = (clientY: number): number | null => {
      const rows = [
        ...document.querySelectorAll<HTMLElement>('[data-profile-link-row]'),
      ];
      if (rows.length === 0) {
        return null;
      }

      let nearestIndex: number | null = null;
      let nearestDistance = Number.POSITIVE_INFINITY;
      for (const row of rows) {
        const rect = row.getBoundingClientRect();
        const index = Number(row.dataset.profileLinkIndex);
        if (!Number.isInteger(index)) {
          continue;
        }
        if (clientY >= rect.top && clientY <= rect.bottom) {
          return index;
        }
        const distance = Math.abs(clientY - (rect.top + rect.bottom) / 2);
        if (distance < nearestDistance) {
          nearestDistance = distance;
          nearestIndex = index;
        }
      }
      return nearestIndex;
    };

    const onPointerMove = (event: globalThis.PointerEvent) => {
      const active = dragRef.current;
      const list = listRef.current;
      if (!active || !list || active.pointerId !== event.pointerId) {
        return;
      }

      const listRect = list.getBoundingClientRect();
      const nextDrag = {
        ...active,
        y: event.clientY,
        listLeft: listRect.left,
        listTop: listRect.top,
        listBottom: listRect.bottom,
      };
      dragRef.current = nextDrag;
      setDrag(nextDrag);

      const current = linksRef.current;
      const from = current.findIndex((link) => link.url === active.url);
      const target = rowIndexFromPoint(event.clientY);
      if (from < 0 || target === null || target === from) {
        return;
      }
      const nextLinks = moveItem(current, from, target);
      linksRef.current = nextLinks;
      previewRef.current = nextLinks;
      setPreview(nextLinks);
    };

    const onPointerUp = (event: globalThis.PointerEvent) => {
      const active = dragRef.current;
      if (!active || active.pointerId !== event.pointerId) {
        return;
      }
      dragRef.current = null;
      setDrag(null);
      const nextLinks = previewRef.current;
      previewRef.current = null;
      setPreview(null);
      if (nextLinks) {
        onChangeRef.current(nextLinks);
      }
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
    };
  }, []);

  const dragTop = drag
    ? clamp(
        drag.y - drag.offsetY,
        drag.listTop,
        Math.max(drag.listTop, drag.listBottom - drag.height),
      )
    : 0;
  const dragged = drag
    ? shownLinks.find((link) => link.url === drag.url)
    : undefined;

  return (
    <>
      <ul ref={listRef} className="profile-link-list">
        {shownLinks.map((link, index) => (
          <LinkRow
            key={link.url}
            link={link}
            links={shownLinks}
            index={index}
            dragging={drag?.url === link.url}
            onRemove={() => {
              onChange(shownLinks.filter((item) => item.url !== link.url));
            }}
            onPointerDown={(event) => {
              const row = event.currentTarget.closest(
                '[data-profile-link-row]',
              );
              const list = listRef.current;
              if (!(row instanceof HTMLElement) || !list) {
                return;
              }
              event.preventDefault();
              const rect = row.getBoundingClientRect();
              const listRect = list.getBoundingClientRect();
              const nextDrag = {
                url: link.url,
                pointerId: event.pointerId,
                offsetY: event.clientY - rect.top,
                y: event.clientY,
                width: rect.width,
                height: rect.height,
                listLeft: listRect.left,
                listTop: listRect.top,
                listBottom: listRect.bottom,
              };
              dragRef.current = nextDrag;
              setDrag(nextDrag);
            }}
            onKeyDown={(event) => {
              if (event.key === 'ArrowUp') {
                event.preventDefault();
                moveLink(index, -1);
              }
              if (event.key === 'ArrowDown') {
                event.preventDefault();
                moveLink(index, 1);
              }
            }}
          />
        ))}
      </ul>
      {drag && dragged
        ? createPortal(
            <div
              className="pointer-events-none fixed z-50 flex items-center gap-2 rounded-popyomi-sm border border-popyomi-accent bg-popyomi-surface px-2 py-1 text-sm shadow-popyomi-panel"
              style={{
                left: drag.listLeft + DRAG_SHIFT_X,
                top: dragTop,
                width: drag.width,
                minHeight: drag.height,
              }}
            >
              <span className="shrink-0 text-popyomi-text-muted">
                <DragHandleIcon />
              </span>
              <span className="min-w-0 flex-1 overflow-hidden">
                <span className="block truncate text-popyomi-text">
                  {profileLinkLabel(dragged)}
                </span>
                <span className="block truncate text-xs text-popyomi-text-muted">
                  {dragged.url}
                </span>
              </span>
            </div>,
            document.body,
          )
        : null}
    </>
  );
}
