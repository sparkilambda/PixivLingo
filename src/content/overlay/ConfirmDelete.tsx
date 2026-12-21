import { useState } from 'react';

export function ConfirmDelete({
  onConfirm,
  disabled = false,
}: {
  onConfirm: () => void;
  disabled?: boolean;
}) {
  const [confirming, setConfirming] = useState(false);

  if (!confirming) {
    return (
      <button
        type="button"
        disabled={disabled}
        onClick={() => {
          setConfirming(true);
        }}
      >
        Delete
      </button>
    );
  }

  return (
    <button type="button" disabled={disabled} onClick={onConfirm}>
      Confirm delete
    </button>
  );
}
