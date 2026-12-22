import { useMemo, useRef, useState } from 'react';
import {
  LANGUAGE_CODES,
  languageNames,
  matchesLanguageQuery,
  type LanguageCode,
} from '../../lib/languages';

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
  const dragFrom = useRef<number | null>(null);
  const listId = 'language-search-results';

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

  return (
    <fieldset className="mt-4">
      <legend className="text-sm font-medium text-pl-text">Languages</legend>
      <ol className="mt-2 flex flex-col gap-1">
        {languages.map((code, index) => {
          const names = languageNames(code);
          const last = languages.length === 1;
          return (
            <li
              key={code}
              data-language-row=""
              data-language-index={index}
              className="flex items-center gap-2 rounded-pl-sm border border-pl-border bg-pl-surface-raised px-2 py-1 text-sm"
            >
              <button
                type="button"
                className="pl-button pl-button-ghost pl-button-icon cursor-grab"
                aria-label={`Drag ${names.native}`}
                onPointerDown={(event) => {
                  dragFrom.current = index;
                  event.currentTarget.setPointerCapture(event.pointerId);
                }}
                onPointerMove={(event) => {
                  if (dragFrom.current === null) {
                    return;
                  }
                  const target = rowIndexFromPoint(event.clientY);
                  if (target === null || target === dragFrom.current) {
                    return;
                  }
                  onChange(moveItem(languages, dragFrom.current, target));
                  dragFrom.current = target;
                }}
                onPointerUp={() => {
                  dragFrom.current = null;
                }}
              >
                ⋮⋮
              </button>
              <span className="w-4 text-pl-text-muted">{index + 1}.</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-pl-text">
                  {names.native}
                </span>
                <span className="block truncate text-xs text-pl-text-muted">
                  {names.english}
                </span>
              </span>
              <span className="flex gap-1">
                <button
                  type="button"
                  className="pl-button pl-button-icon"
                  aria-label={`Move ${names.native} up`}
                  disabled={index === 0}
                  onClick={() => {
                    moveLanguage(index, -1);
                  }}
                >
                  Up
                </button>
                <button
                  type="button"
                  className="pl-button pl-button-icon"
                  aria-label={`Move ${names.native} down`}
                  disabled={index === languages.length - 1}
                  onClick={() => {
                    moveLanguage(index, 1);
                  }}
                >
                  Down
                </button>
                <button
                  type="button"
                  className="pl-button pl-button-icon pl-button-danger"
                  aria-label={`Remove ${names.native}`}
                  disabled={last}
                  onClick={() => {
                    removeLanguage(code);
                  }}
                >
                  Remove
                </button>
              </span>
            </li>
          );
        })}
      </ol>
      <div className="relative mt-2">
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
                  <span className="block">{names.native}</span>
                  <span className="block text-xs text-pl-text-muted">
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
