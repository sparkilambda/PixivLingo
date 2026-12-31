import { MODES, type Mode } from '../../lib/storage';

const MODE_LABELS: Record<Mode, string> = {
  translation: 'Translation',
  study: 'Study',
  disabled: 'Disabled',
};

export function ModeSection({
  mode,
  onChange,
}: {
  mode: Mode;
  onChange: (mode: Mode) => void;
}) {
  return (
    <fieldset className="mt-4">
      <legend className="text-sm font-medium text-popyomi-text">Mode</legend>
      <div className="popyomi-segmented mt-2">
        {MODES.map((value) => (
          <label key={value}>
            <input
              type="radio"
              name="mode"
              value={value}
              checked={mode === value}
              onChange={() => {
                onChange(value);
              }}
            />
            {MODE_LABELS[value]}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
