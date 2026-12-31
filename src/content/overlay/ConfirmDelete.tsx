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
        className="popyomi-button popyomi-button-danger"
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
    <button
      type="button"
      className="popyomi-button popyomi-button-danger"
      disabled={disabled}
      onClick={onConfirm}
    >
      Confirm delete
    </button>
  );
}
