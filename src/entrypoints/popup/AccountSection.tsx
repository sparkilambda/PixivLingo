import type { RefObject } from 'react';
import type { AccountForm, PublicSession } from '../../lib/storage';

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
}) {
  return (
    <fieldset className="mt-4">
      <legend className="text-sm font-medium text-pl-text">Account</legend>
      {session ? (
        <div className="mt-2 flex flex-col gap-2 text-sm text-pl-text">
          <p>Signed in as {session.username}</p>
          <button
            type="button"
            className="pl-button pl-button-secondary"
            disabled={authBusy}
            onClick={onSignOut}
          >
            Sign out
          </button>
        </div>
      ) : accountForm === 'sign-in' ? (
        <form
          className="mt-2 flex flex-col gap-2 text-sm text-pl-text"
          onSubmit={(event) => {
            event.preventDefault();
            onSignIn();
          }}
        >
          <label className="flex flex-col gap-1">
            Username
            <input
              type="text"
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              className="pl-input lowercase"
              value={username}
              onChange={(event) => {
                onUsername(event.target.value);
              }}
            />
          </label>
          <label className="flex flex-col gap-1">
            Password
            <input
              type="password"
              autoComplete="current-password"
              className="pl-input"
              value={password}
              onChange={(event) => {
                onPassword(event.target.value);
              }}
            />
          </label>
          <button
            type="submit"
            className="pl-button pl-button-primary"
            disabled={
              authBusy || username.trim().length === 0 || password.length === 0
            }
          >
            Sign in
          </button>
          <button
            type="button"
            className="pl-button pl-button-secondary"
            disabled={authBusy}
            onClick={() => {
              onShowForm('sign-up');
            }}
          >
            Create account
          </button>
          <p className="text-xs text-pl-text-muted">
            A forgotten password is reset by the operator.
          </p>
        </form>
      ) : (
        <form
          className="mt-2 flex flex-col gap-2 text-sm text-pl-text"
          onSubmit={(event) => {
            event.preventDefault();
            onSignUp();
          }}
        >
          <label className="flex flex-col gap-1">
            Username
            <input
              type="text"
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              className="pl-input lowercase"
              value={username}
              onChange={(event) => {
                onUsername(event.target.value);
              }}
            />
          </label>
          <label className="flex flex-col gap-1">
            Email
            <input
              type="email"
              autoComplete="email"
              className="pl-input"
              value={email}
              onChange={(event) => {
                onEmail(event.target.value);
              }}
            />
          </label>
          <label className="flex flex-col gap-1">
            Password
            <input
              type="password"
              autoComplete="new-password"
              className="pl-input"
              value={password}
              onChange={(event) => {
                onPassword(event.target.value);
              }}
            />
          </label>
          <label className="flex flex-col gap-1">
            Confirm password
            <input
              type="password"
              autoComplete="new-password"
              className="pl-input"
              value={confirmPassword}
              onChange={(event) => {
                onConfirmPassword(event.target.value);
              }}
            />
          </label>
          <button
            type="submit"
            className="pl-button pl-button-primary"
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
            className="pl-button pl-button-secondary"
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
        <p ref={authErrorRef} className="mt-2 text-xs text-pl-danger">
          {authError}
        </p>
      ) : null}
    </fieldset>
  );
}
