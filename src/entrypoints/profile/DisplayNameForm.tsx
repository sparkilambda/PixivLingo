import { useState } from 'react';
import { sendSetDisplayName } from '../../lib/messages';
import type { DisplayNameErrorCode } from '../../lib/types';

export function displayNameErrorMessage(code: DisplayNameErrorCode): string {
  if (code === 'taken') {
    return 'That display name is taken.';
  }
  if (code === 'invalid') {
    return 'That display name is invalid.';
  }
  if (code === 'rate_limited') {
    return 'Too many changes, try later.';
  }
  if (code === 'restricted') {
    return 'You cannot change your display name while restricted.';
  }
  if (code === 'unauthorized') {
    return 'Sign in from the PixivLingo popup to change your display name.';
  }
  if (code === 'forbidden') {
    return 'You cannot change this display name.';
  }
  return 'Could not save the display name. Try again.';
}

export function DisplayNameForm({
  displayName,
  onSaved,
}: {
  displayName: string | null;
  onSaved: () => Promise<void> | void;
}) {
  const [draft, setDraft] = useState(displayName ?? '');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const save = async (next: string | null) => {
    setBusy(true);
    setError(null);
    const response = await sendSetDisplayName(next);
    setBusy(false);
    if (!response.ok) {
      setError(displayNameErrorMessage(response.error));
      return;
    }
    setDraft(response.value.displayName ?? '');
    await onSaved();
  };

  return (
    <form
      className="profile-display-name"
      onSubmit={(event) => {
        event.preventDefault();
        void save(draft);
      }}
    >
      <label className="profile-display-name-label">
        Display name
        <input
          className="pl-input"
          type="text"
          value={draft}
          autoComplete="nickname"
          onChange={(event) => {
            setDraft(event.target.value);
          }}
        />
      </label>
      <div className="profile-actions">
        <button
          type="submit"
          className="pl-button pl-button-primary"
          disabled={busy}
        >
          Save
        </button>
        <button
          type="button"
          className="pl-button"
          disabled={busy || displayName === null}
          onClick={() => {
            void save(null);
          }}
        >
          Clear
        </button>
      </div>
      {error ? (
        <p className="profile-error" aria-live="polite">
          {error}
        </p>
      ) : null}
    </form>
  );
}
