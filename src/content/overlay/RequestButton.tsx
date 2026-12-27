import { languageLabel, type LanguageCode } from '../../lib/languages';

export type RequestButtonProps = {
  language: LanguageCode;
  count: number;
  requested: boolean;
  expanded: boolean;
  onBar?: boolean;
  onClick: () => void;
};

export function RequestButton({
  language,
  count,
  requested,
  expanded,
  onBar = false,
  onClick,
}: RequestButtonProps) {
  return (
    <button
      type="button"
      className={[
        'pixiv-lingo-request',
        onBar ? 'is-bar' : 'pl-button pl-button-secondary',
      ]
        .filter(Boolean)
        .join(' ')}
      aria-pressed={requested}
      aria-expanded={expanded}
      onClick={onClick}
    >
      {requested ? 'Requested' : 'Request translation'}
      <span className="pixiv-lingo-language-tag pl-chip">
        「{languageLabel(language)}」
      </span>
      <span>{count}</span>
    </button>
  );
}
