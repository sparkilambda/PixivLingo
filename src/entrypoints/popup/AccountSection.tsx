import type { RefObject } from 'react';
import type { AccountForm, PublicSession } from '../../lib/storage';
import { PasswordField } from './PasswordField';
import { UsernameField } from './UsernameField';

export function AccountSection({
  session,
  accountForm,
  username,
  email,
  password,
  confirmPassword,
  authError,
  authBusy,
  authErrorRef,
  onShowForm,
  onUsername,
  onEmail,
  onPassword,
  onConfirmPassword,
  onSignIn,
  onSignUp,
  onSignOut,
  onOpenProfile,
  onOpenModeration,
  showModeration,
}: {
  session: PublicSession | null;
  accountForm: AccountForm;
  username: string;
  email: string;
  password: string;
  confirmPassword: string;
  authError: string | null;
  authBusy: boolean;
  authErrorRef: RefObject<HTMLParagraphElement | null>;
  onShowForm: (form: AccountForm) => void;
  onUsername: (value: string) => void;
  onEmail: (value: string) => void;
  onPassword: (value: string) => void;
  onConfirmPassword: (value: string) => void;
  onSignIn: () => void;
  onSignUp: () => void;
  onSignOut: () => void;
  onOpenProfile: () => void;
  onOpenModeration: () => void;
  showModeration: boolean;
}) {
  return (
    <fieldset className="mt-4">
      <legend className="text-sm font-medium text-popyomi-text">Account</legend>
      {session ? (
        <div className="mt-2 flex flex-col gap-2 text-sm text-popyomi-text">
          <p>Signed in as {session.username}</p>
          <button
            type="button"
            className="popyomi-button popyomi-button-secondary"
            onClick={onOpenProfile}
          >
            My profile
          </button>
          {showModeration ? (
            <button
              type="button"
              className="popyomi-button popyomi-button-secondary"
              onClick={onOpenModeration}
            >
              Moderation
            </button>
          ) : null}
          <button
            type="button"
            className="popyomi-button popyomi-button-secondary"
            disabled={authBusy}
            onClick={onSignOut}
          >
            Sign out
          </button>
        </div>
      ) : accountForm === 'sign-in' ? (
        <form
          className="mt-2 flex flex-col gap-2 text-sm text-popyomi-text"
          onSubmit={(event) => {
            event.preventDefault();
            onSignIn();
          }}
        >
          <UsernameField value={username} onChange={onUsername} />
          <PasswordField
            label="Password"
            autoComplete="current-password"
            value={password}
            onChange={onPassword}
          />
          <button
            type="submit"
            className="popyomi-button popyomi-button-primary"
            disabled={
              authBusy || username.trim().length === 0 || password.length === 0
            }
          >
            Sign in
          </button>
          <button
            type="button"
            className="popyomi-button popyomi-button-secondary"
            disabled={authBusy}
            onClick={() => {
              onShowForm('sign-up');
            }}
          >
            Create account
          </button>
          <p className="text-xs text-popyomi-text-muted">
            A forgotten password is reset by the operator.
          </p>
        </form>
      ) : (
        <form
          className="mt-2 flex flex-col gap-2 text-sm text-popyomi-text"
          onSubmit={(event) => {
            event.preventDefault();
            onSignUp();
          }}
        >
          <UsernameField value={username} onChange={onUsername} />
          <label className="flex flex-col gap-1">
            Email
            <input
              type="email"
              autoComplete="email"
              className="popyomi-input"
              value={email}
              onChange={(event) => {
                onEmail(event.target.value);
              }}
            />
          </label>
          <PasswordField
            label="Password"
            autoComplete="new-password"
            value={password}
            onChange={onPassword}
          />
          <PasswordField
            label="Confirm password"
            autoComplete="new-password"
            value={confirmPassword}
            onChange={onConfirmPassword}
          />
          <button
            type="submit"
            className="popyomi-button popyomi-button-primary"
            disabled={
              authBusy ||
              username.trim().length === 0 ||
              email.trim().length === 0 ||
              password.length === 0 ||
              confirmPassword.length === 0
            }
          >
            Create account
          </button>
          <button
            type="button"
            className="popyomi-button popyomi-button-secondary"
            disabled={authBusy}
            onClick={() => {
              onShowForm('sign-in');
            }}
          >
            Sign in
          </button>
        </form>
      )}
      {authError ? (
        <p ref={authErrorRef} className="mt-2 text-xs text-popyomi-danger">
          {authError}
        </p>
      ) : null}
    </fieldset>
  );
}
