import { languageLabel, type LanguageCode } from '../../lib/languages';

export type RequestButtonProps = {
  language: LanguageCode;
  count: number;
  requested: boolean;
  expanded: boolean;
  onClick: () => void;
};

export function RequestButton({
  language,
  count,
  requested,
  expanded,
  onClick,
}: RequestButtonProps) {
  return (
    <button
      type="button"
      className="pixiv-lingo-request pl-button pl-button-secondary"
      aria-pressed={requested}
      aria-expanded={expanded}
      onClick={onClick}
    >
      {requested ? 'Requested' : 'Request translation'}
      <span className="pixiv-lingo-language-tag pl-chip">
        {languageLabel(language)}
      </span>
      <span>{count}</span>
    </button>
  );
}
