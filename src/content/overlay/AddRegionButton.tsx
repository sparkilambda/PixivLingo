export type AddRegionButtonProps = {
  drawing: boolean;
  onStart: () => void;
  onCancel: () => void;
};

export function AddRegionButton({
  drawing,
  onStart,
  onCancel,
}: AddRegionButtonProps) {
  return (
    <button
      type="button"
      className="popyomi-add-region popyomi-button popyomi-button-secondary"
      onClick={drawing ? onCancel : onStart}
    >
      {drawing ? 'Cancel' : 'Add region'}
    </button>
  );
}
