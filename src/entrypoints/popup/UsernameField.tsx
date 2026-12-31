export function UsernameField({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="flex flex-col gap-1">
      Username
      <input
        type="text"
        autoComplete="username"
        autoCapitalize="none"
        spellCheck={false}
        className="popyomi-input lowercase"
        value={value}
        onChange={(event) => {
          onChange(event.target.value);
        }}
      />
    </label>
  );
}
