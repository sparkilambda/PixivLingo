import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from 'react';
import { createPortal } from 'react-dom';
import {
  LANGUAGE_CODES,
  languageNames,
  matchesLanguageQuery,
  type LanguageCode,
} from '../../lib/languages';

const DRAG_SHIFT_X = 8;

type DragState = {
  code: LanguageCode;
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

function LanguagePill({
  code,
  index,
  last,
  dragging,
  onRemove,
  onPointerDown,
  onKeyDown,
}: {
  code: LanguageCode;
  index: number;
  last: boolean;
  dragging: boolean;
  onRemove: () => void;
  onPointerDown: (event: PointerEvent<HTMLButtonElement>) => void;
  onKeyDown: (event: KeyboardEvent<HTMLButtonElement>) => void;
}) {
  const names = languageNames(code);
  return (
    <li
      data-language-row=""
      data-language-index={index}
      className={`flex min-w-0 items-center gap-2 rounded-popyomi-sm border border-popyomi-border bg-popyomi-surface-raised px-2 py-1 text-sm ${
        dragging ? 'opacity-40' : ''
      }`}
    >
      <button
        type="button"
        className="popyomi-button popyomi-button-ghost popyomi-button-icon shrink-0 cursor-grab touch-none text-popyomi-text-muted"
        aria-label={`Drag ${names.native}`}
        onPointerDown={onPointerDown}
        onKeyDown={onKeyDown}
      >
        <DragHandleIcon />
      </button>
      <span className="w-4 shrink-0 text-popyomi-text-muted">{index + 1}.</span>
      <span className="min-w-0 flex-1 overflow-hidden">
        <span className="block truncate text-popyomi-text">{names.native}</span>
        <span className="block truncate text-xs text-popyomi-text-muted">
          {names.english}
        </span>
      </span>
      <button
        type="button"
        className="popyomi-button popyomi-button-icon popyomi-button-danger shrink-0"
        aria-label={`Remove ${names.native}`}
        disabled={last}
        onClick={onRemove}
      >
        Remove
      </button>
    </li>
  );
}

export function LanguagesSection({
  languages,
  onChange,
}: {
  languages: LanguageCode[];
  onChange: (languages: LanguageCode[]) => void;
}) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [drag, setDrag] = useState<DragState | null>(null);
  const [preview, setPreview] = useState<LanguageCode[] | null>(null);
  const languagesRef = useRef(languages);
  const previewRef = useRef<LanguageCode[] | null>(null);
  const onChangeRef = useRef(onChange);
  const dragRef = useRef<DragState | null>(null);
  const shownLanguages = preview ?? languages;
  const listRef = useRef<HTMLOListElement>(null);
  const listId = 'language-search-results';

  useEffect(() => {
    languagesRef.current = preview ?? languages;
  }, [languages, preview]);

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  const results = useMemo(() => {
    return LANGUAGE_CODES.filter(
      (code) =>
        !shownLanguages.includes(code) && matchesLanguageQuery(code, query),
    );
  }, [shownLanguages, query]);

  const addLanguage = (code: LanguageCode) => {
    if (shownLanguages.includes(code)) {
      return;
    }
    onChange([...shownLanguages, code]);
    setQuery('');
    setOpen(false);
    setActiveIndex(0);
  };

  const removeLanguage = (code: LanguageCode) => {
    if (shownLanguages.length === 1) {
      return;
    }
    onChange(shownLanguages.filter((language) => language !== code));
  };

  const moveLanguage = (index: number, offset: number) => {
    const target = index + offset;
    if (target < 0 || target >= shownLanguages.length) {
      return;
    }
    onChange(moveItem(shownLanguages, index, target));
  };

  useEffect(() => {
    const rowIndexFromPoint = (clientY: number): number | null => {
      const rows = [
        ...document.querySelectorAll<HTMLElement>('[data-language-row]'),
      ];
      if (rows.length === 0) {
        return null;
      }

      let nearestIndex: number | null = null;
      let nearestDistance = Number.POSITIVE_INFINITY;
      for (const row of rows) {
        const rect = row.getBoundingClientRect();
        const index = Number(row.dataset.languageIndex);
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

      const current = languagesRef.current;
      const from = current.indexOf(active.code);
      const target = rowIndexFromPoint(event.clientY);
      if (from < 0 || target === null || target === from) {
        return;
      }
      const nextLanguages = moveItem(current, from, target);
      languagesRef.current = nextLanguages;
      previewRef.current = nextLanguages;
      setPreview(nextLanguages);
    };

    const onPointerUp = (event: globalThis.PointerEvent) => {
      const active = dragRef.current;
      if (!active || active.pointerId !== event.pointerId) {
        return;
      }
      dragRef.current = null;
      setDrag(null);
      const nextLanguages = previewRef.current;
      previewRef.current = null;
      setPreview(null);
      if (nextLanguages) {
        onChangeRef.current(nextLanguages);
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

  return (
    <fieldset className="mt-4 min-w-0">
      <legend className="text-sm font-medium text-popyomi-text">
        Languages
      </legend>
      <ol ref={listRef} className="mt-2 flex min-w-0 flex-col gap-1">
        {shownLanguages.map((code, index) => (
          <LanguagePill
            key={code}
            code={code}
            index={index}
            last={shownLanguages.length === 1}
            dragging={drag?.code === code}
            onRemove={() => {
              removeLanguage(code);
            }}
            onPointerDown={(event) => {
              const row = event.currentTarget.closest('[data-language-row]');
              const list = listRef.current;
              if (!(row instanceof HTMLElement) || !list) {
                return;
              }
              event.preventDefault();
              const rect = row.getBoundingClientRect();
              const listRect = list.getBoundingClientRect();
              const nextDrag = {
                code,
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
                moveLanguage(index, -1);
              }
              if (event.key === 'ArrowDown') {
                event.preventDefault();
                moveLanguage(index, 1);
              }
            }}
          />
        ))}
      </ol>
      {drag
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
                  {languageNames(drag.code).native}
                </span>
                <span className="block truncate text-xs text-popyomi-text-muted">
                  {languageNames(drag.code).english}
                </span>
              </span>
            </div>,
            document.body,
          )
        : null}
      <div className="relative mt-2 min-w-0">
        <label className="flex flex-col gap-1 text-sm text-popyomi-text">
          Add a language
          <input
            type="text"
            role="combobox"
            aria-expanded={open}
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={
              open && results[activeIndex]
                ? `language-option-${results[activeIndex]}`
                : undefined
            }
            className="popyomi-input"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setOpen(true);
              setActiveIndex(0);
            }}
            onFocus={() => {
              setOpen(true);
            }}
            onKeyDown={(event) => {
              if (event.key === 'ArrowDown') {
                event.preventDefault();
                setOpen(true);
                setActiveIndex((current) =>
                  results.length === 0
                    ? 0
                    : Math.min(current + 1, results.length - 1),
                );
                return;
              }
              if (event.key === 'ArrowUp') {
                event.preventDefault();
                setActiveIndex((current) => Math.max(current - 1, 0));
                return;
              }
              if (event.key === 'Enter') {
                event.preventDefault();
                const code = results[activeIndex];
                if (code) {
                  addLanguage(code);
                }
                return;
              }
              if (event.key === 'Escape') {
                setOpen(false);
              }
            }}
          />
        </label>
        {open && results.length > 0 ? (
          <ul
            id={listId}
            role="listbox"
            className="absolute z-10 mt-1 max-h-40 w-full overflow-auto rounded-popyomi-sm border border-popyomi-border bg-popyomi-surface py-1 shadow-popyomi-panel"
          >
            {results.map((code, index) => {
              const names = languageNames(code);
              return (
                <li
                  key={code}
                  id={`language-option-${code}`}
                  role="option"
                  aria-selected={index === activeIndex}
                  className={`cursor-pointer px-2 py-1 text-sm ${
                    index === activeIndex
                      ? 'bg-popyomi-surface-raised text-popyomi-text'
                      : 'text-popyomi-text'
                  }`}
                  onMouseDown={(event) => {
                    event.preventDefault();
                    addLanguage(code);
                  }}
                >
                  <span className="block truncate">{names.native}</span>
                  <span className="block truncate text-xs text-popyomi-text-muted">
                    {names.english}
                  </span>
                </li>
              );
            })}
          </ul>
        ) : null}
      </div>
    </fieldset>
  );
}
