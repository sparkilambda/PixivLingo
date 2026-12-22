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
      className="pixiv-lingo-add-region pl-button pl-button-secondary"
      onClick={drawing ? onCancel : onStart}
    >
      {drawing ? 'Cancel' : 'Add region'}
    </button>
  );
}
