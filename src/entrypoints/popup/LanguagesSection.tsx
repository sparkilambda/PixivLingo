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

type DragState = {
  code: LanguageCode;
  pointerId: number;
  offsetX: number;
  offsetY: number;
  x: number;
  y: number;
  width: number;
  height: number;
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

function LanguagePill({
  code,
  index,
  last,
  dragging,
  onRemove,
  onPointerDown,
  onPointerMove,
  onPointerUp,
  onKeyDown,
}: {
  code: LanguageCode;
  index: number;
  last: boolean;
  dragging: boolean;
  onRemove: () => void;
  onPointerDown: (event: PointerEvent<HTMLButtonElement>) => void;
  onPointerMove: (event: PointerEvent<HTMLButtonElement>) => void;
  onPointerUp: (event: PointerEvent<HTMLButtonElement>) => void;
  onKeyDown: (event: KeyboardEvent<HTMLButtonElement>) => void;
}) {
  const names = languageNames(code);
  return (
    <li
      data-language-row=""
      data-language-index={index}
      className={`flex min-w-0 items-center gap-2 rounded-pl-sm border border-pl-border bg-pl-surface-raised px-2 py-1 text-sm ${
        dragging ? 'opacity-40' : ''
      }`}
    >
      <button
        type="button"
        className="pl-button pl-button-ghost pl-button-icon shrink-0 cursor-grab touch-none"
        aria-label={`Drag ${names.native}`}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onKeyDown={onKeyDown}
      >
        ⋮⋮
      </button>
      <span className="w-4 shrink-0 text-pl-text-muted">{index + 1}.</span>
      <span className="min-w-0 flex-1 overflow-hidden">
        <span className="block truncate text-pl-text">{names.native}</span>
        <span className="block truncate text-xs text-pl-text-muted">
          {names.english}
        </span>
      </span>
      <button
        type="button"
        className="pl-button pl-button-icon pl-button-danger shrink-0"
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
  const languagesRef = useRef(languages);
  const dragRef = useRef<DragState | null>(null);
  const listId = 'language-search-results';

  useEffect(() => {
    languagesRef.current = languages;
  }, [languages]);

  const results = useMemo(() => {
    return LANGUAGE_CODES.filter(
      (code) => !languages.includes(code) && matchesLanguageQuery(code, query),
    );
  }, [languages, query]);

  const addLanguage = (code: LanguageCode) => {
    if (languages.includes(code)) {
      return;
    }
    onChange([...languages, code]);
    setQuery('');
    setOpen(false);
    setActiveIndex(0);
  };

  const removeLanguage = (code: LanguageCode) => {
    if (languages.length === 1) {
      return;
    }
    onChange(languages.filter((language) => language !== code));
  };

  const moveLanguage = (index: number, offset: number) => {
    const target = index + offset;
    if (target < 0 || target >= languages.length) {
      return;
    }
    onChange(moveItem(languages, index, target));
  };

  const rowIndexFromPoint = (clientY: number): number | null => {
    const rows = document.querySelectorAll<HTMLElement>('[data-language-row]');
    for (const row of rows) {
      const rect = row.getBoundingClientRect();
      if (clientY >= rect.top && clientY <= rect.bottom) {
        const index = Number(row.dataset.languageIndex);
        return Number.isInteger(index) ? index : null;
      }
    }
    return null;
  };

  const endDrag = () => {
    dragRef.current = null;
    setDrag(null);
  };

  return (
    <fieldset className="mt-4 min-w-0">
      <legend className="text-sm font-medium text-pl-text">Languages</legend>
      <ol className="mt-2 flex min-w-0 flex-col gap-1">
        {languages.map((code, index) => (
          <LanguagePill
            key={code}
            code={code}
            index={index}
            last={languages.length === 1}
            dragging={drag?.code === code}
            onRemove={() => {
              removeLanguage(code);
            }}
            onPointerDown={(event) => {
              const row = event.currentTarget.closest('[data-language-row]');
              if (!(row instanceof HTMLElement)) {
                return;
              }
              const rect = row.getBoundingClientRect();
              event.currentTarget.setPointerCapture(event.pointerId);
              const nextDrag = {
                code,
                pointerId: event.pointerId,
                offsetX: event.clientX - rect.left,
                offsetY: event.clientY - rect.top,
                x: event.clientX,
                y: event.clientY,
                width: rect.width,
                height: rect.height,
              };
              dragRef.current = nextDrag;
              setDrag(nextDrag);
            }}
            onPointerMove={(event) => {
              const active = dragRef.current;
              if (!active || active.pointerId !== event.pointerId) {
                return;
              }
              const nextDrag = {
                ...active,
                x: event.clientX,
                y: event.clientY,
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
              onChange(nextLanguages);
            }}
            onPointerUp={endDrag}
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
              className="pointer-events-none fixed z-50 flex items-center gap-2 rounded-pl-sm border border-pl-accent bg-pl-surface px-2 py-1 text-sm shadow-pl-panel"
              style={{
                left: drag.x - drag.offsetX,
                top: drag.y - drag.offsetY,
                width: drag.width,
                minHeight: drag.height,
              }}
            >
              <span className="shrink-0 text-pl-text-muted">⋮⋮</span>
              <span className="min-w-0 flex-1 overflow-hidden">
                <span className="block truncate text-pl-text">
                  {languageNames(drag.code).native}
                </span>
                <span className="block truncate text-xs text-pl-text-muted">
                  {languageNames(drag.code).english}
                </span>
              </span>
            </div>,
            document.body,
          )
        : null}
      <div className="relative mt-2 min-w-0">
        <label className="flex flex-col gap-1 text-sm text-pl-text">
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
            className="pl-input"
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
            className="absolute z-10 mt-1 max-h-40 w-full overflow-auto rounded-pl-sm border border-pl-border bg-pl-surface py-1 shadow-pl-panel"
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
                      ? 'bg-pl-surface-raised text-pl-text'
                      : 'text-pl-text'
                  }`}
                  onMouseDown={(event) => {
                    event.preventDefault();
                    addLanguage(code);
                  }}
                >
                  <span className="block truncate">{names.native}</span>
                  <span className="block truncate text-xs text-pl-text-muted">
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
