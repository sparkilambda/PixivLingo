import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { fakeBrowser } from 'wxt/testing/fake-browser';
import { browser } from 'wxt/browser';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  accountDraftItem,
  debugOverlayItem,
  languagesItem,
  modeItem,
  providerSourceItem,
  sessionItem,
} from '../../lib/storage';
import App from './App';

function radio(name: string): HTMLInputElement {
  return screen.getByRole('radio', { name });
}

function languageCheckbox(name: string): HTMLInputElement {
  return screen.getByRole('checkbox', { name });
}

function debugCheckbox(): HTMLInputElement {
  return screen.getByRole('checkbox', { name: 'Debug overlay' });
}

describe('App', () => {
  beforeEach(() => {
    fakeBrowser.reset();
    vi.stubEnv('WXT_API_BASE_URL', '');
    vi.spyOn(browser.runtime, 'sendMessage').mockResolvedValue(undefined);
    vi.spyOn(HTMLElement.prototype, 'scrollIntoView').mockImplementation(
      () => undefined,
    );
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  });

  it('renders the PixivLingo heading', async () => {
    render(<App />);
    await screen.findByRole('heading', { name: 'PixivLingo' });
  });

  it('shows Disabled and English when nothing is stored', async () => {
    render(<App />);

    await screen.findByRole('radio', { name: 'Disabled' });
    expect(radio('Disabled').checked).toBe(true);
    expect(languageCheckbox('English').checked).toBe(true);
    expect(languageCheckbox('English').disabled).toBe(true);
    expect(languageCheckbox('Español').checked).toBe(false);
    expect(languageCheckbox('Português').checked).toBe(false);
    expect(debugCheckbox().checked).toBe(false);
  });

  it('persists a mode and language change', async () => {
    render(<App />);

    fireEvent.click(await screen.findByRole('radio', { name: 'Study' }));
    fireEvent.click(languageCheckbox('Português'));

    await vi.waitFor(async () => {
      expect(await modeItem.getValue()).toBe('study');
      expect(await languagesItem.getValue()).toEqual(['en', 'pt']);
    });
  });

  it('keeps the last selected language checked', async () => {
    render(<App />);

    await screen.findByRole('checkbox', { name: 'English' });
    fireEvent.click(languageCheckbox('English'));

    expect(languageCheckbox('English').checked).toBe(true);
    expect(await languagesItem.getValue()).toEqual(['en']);
  });

  it('reorders languages with the move buttons', async () => {
    render(<App />);

    fireEvent.click(await screen.findByRole('checkbox', { name: 'Português' }));
    fireEvent.click(screen.getByRole('button', { name: 'Move Português up' }));

    await vi.waitFor(async () => {
      expect(await languagesItem.getValue()).toEqual(['pt', 'en']);
    });
  });

  it('persists a debug overlay change', async () => {
    render(<App />);

    fireEvent.click(
      await screen.findByRole('checkbox', { name: 'Debug overlay' }),
    );

    await vi.waitFor(async () => {
      expect(await debugOverlayItem.getValue()).toBe(true);
    });
  });

  it('shows the last stored mode and languages after a remount', async () => {
    await modeItem.setValue('translation');
    await languagesItem.setValue(['es', 'pt']);
    await debugOverlayItem.setValue(true);

    const { unmount } = render(<App />);
    await screen.findByRole('radio', { name: 'Translation' });
    expect(radio('Translation').checked).toBe(true);
    expect(languageCheckbox('English').checked).toBe(false);
    expect(languageCheckbox('Español').checked).toBe(true);
    expect(languageCheckbox('Português').checked).toBe(true);
    expect(debugCheckbox().checked).toBe(true);

    unmount();
    render(<App />);

    await screen.findByRole('radio', { name: 'Translation' });
    expect(radio('Translation').checked).toBe(true);
    expect(languageCheckbox('Español').checked).toBe(true);
    expect(languageCheckbox('Português').checked).toBe(true);
    expect(debugCheckbox().checked).toBe(true);
  });

  it('defaults to Mock and disables Remote without an API URL', async () => {
    render(<App />);

    await screen.findByRole('radio', { name: 'Mock' });
    expect(screen.getByRole('radio', { name: 'Mock' })).toHaveProperty(
      'checked',
      true,
    );
    expect(screen.getByRole('radio', { name: 'Remote' })).toHaveProperty(
      'disabled',
      true,
    );
    expect(
      screen.getByText('Remote needs WXT_API_BASE_URL in this build.'),
    ).toBeTruthy();
  });

  it('persists a remote data source when the API URL is set', async () => {
    vi.stubEnv('WXT_API_BASE_URL', 'http://localhost:8787');
    render(<App />);

    fireEvent.click(await screen.findByRole('radio', { name: 'Remote' }));

    await vi.waitFor(async () => {
      expect(await providerSourceItem.getValue()).toBe('remote');
    });
  });

  it('shows the stored session before the Worker refresh returns', async () => {
    await sessionItem.setValue({
      token: 'session-token',
      userId: 'user-1',
      username: 'reader',
      email: 'reader@example.com',
      expiresAt: '2027-01-19T00:00:00.000Z',
      role: 'user',
    });

    let finishRefresh: ((value: unknown) => void) | undefined;
    const refresh = new Promise<unknown>((resolve) => {
      finishRefresh = resolve;
    });
    const sendMessage = vi.spyOn(browser.runtime, 'sendMessage');
    sendMessage.mockImplementation(async (message: unknown) => {
      if (
        typeof message === 'object' &&
        message !== null &&
        'type' in message &&
        message.type === 'authGetSession'
      ) {
        return refresh;
      }
      return null;
    });

    render(<App />);
    expect(await screen.findByText('Signed in as reader')).toBeTruthy();
    await vi.waitFor(() => {
      expect(finishRefresh).toEqual(expect.any(Function));
    });

    finishRefresh?.({
      token: 'session-token',
      userId: 'user-1',
      username: 'writer',
      email: 'reader@example.com',
      expiresAt: '2027-01-19T00:00:00.000Z',
      role: 'user',
    });
    expect(await screen.findByText('Signed in as writer')).toBeTruthy();
  });

  it('signs in and then signs out', async () => {
    const sendMessage = vi.spyOn(browser.runtime, 'sendMessage');
    sendMessage.mockImplementation(async (message: unknown) => {
      if (
        typeof message === 'object' &&
        message !== null &&
        'type' in message &&
        message.type === 'authSignIn'
      ) {
        return {
          ok: true,
          value: {
            token: 'session-token',
            userId: 'user-1',
            username: 'reader',
            email: 'reader@example.com',
            expiresAt: '2027-01-19T00:00:00.000Z',
            role: 'user',
          },
        };
      }
      return null;
    });

    render(<App />);
    fireEvent.change(await screen.findByLabelText('Username'), {
      target: { value: 'reader' },
    });
    fireEvent.change(screen.getByLabelText('Password'), {
      target: { value: 'correct horse' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(await screen.findByText('Signed in as reader')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Sign out' }));
    expect(
      await screen.findByRole('button', { name: 'Create account' }),
    ).toBeTruthy();
  });

  it('creates an account from the sign-up form', async () => {
    const sendMessage = vi.spyOn(browser.runtime, 'sendMessage');
    sendMessage.mockImplementation(async (message: unknown) => {
      if (
        typeof message === 'object' &&
        message !== null &&
        'type' in message &&
        message.type === 'authSignUp'
      ) {
        return {
          ok: true,
          value: {
            token: 'session-token',
            userId: 'user-1',
            username: 'reader',
            email: 'reader@example.com',
            expiresAt: '2027-01-19T00:00:00.000Z',
            role: 'user',
          },
        };
      }
      return null;
    });

    render(<App />);
    fireEvent.click(
      await screen.findByRole('button', { name: 'Create account' }),
    );
    fireEvent.change(screen.getByLabelText('Username'), {
      target: { value: 'reader' },
    });
    fireEvent.change(screen.getByLabelText('Email'), {
      target: { value: 'reader@example.com' },
    });
    fireEvent.change(screen.getByLabelText('Password'), {
      target: { value: 'correct horse' },
    });
    fireEvent.change(screen.getByLabelText('Confirm password'), {
      target: { value: 'correct horse' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Create account' }));

    expect(await screen.findByText('Signed in as reader')).toBeTruthy();
  });

  it('shows the username in lowercase as it is typed', async () => {
    render(<App />);
    fireEvent.click(
      await screen.findByRole('button', { name: 'Create account' }),
    );
    fireEvent.change(screen.getByLabelText('Username'), {
      target: { value: 'ReaDer' },
    });

    expect(screen.getByLabelText('Username')).toHaveProperty('value', 'reader');
  });

  it('restores the create-account fields after the popup closes', async () => {
    const { unmount } = render(<App />);
    fireEvent.click(
      await screen.findByRole('button', { name: 'Create account' }),
    );
    fireEvent.change(screen.getByLabelText('Username'), {
      target: { value: 'ReaDer' },
    });
    fireEvent.change(screen.getByLabelText('Email'), {
      target: { value: 'reader@example.com' },
    });
    fireEvent.change(screen.getByLabelText('Password'), {
      target: { value: 'horses' },
    });
    fireEvent.change(screen.getByLabelText('Confirm password'), {
      target: { value: 'horses' },
    });

    await vi.waitFor(async () => {
      expect(await accountDraftItem.getValue()).toEqual({
        form: 'sign-up',
        username: 'reader',
        email: 'reader@example.com',
        password: 'horses',
        confirmPassword: 'horses',
      });
    });

    unmount();
    render(<App />);

    expect(await screen.findByLabelText('Email')).toHaveProperty(
      'value',
      'reader@example.com',
    );
    expect(screen.getByLabelText('Username')).toHaveProperty('value', 'reader');
    expect(screen.getByLabelText('Password')).toHaveProperty('value', 'horses');
    expect(screen.getByLabelText('Confirm password')).toHaveProperty(
      'value',
      'horses',
    );
  });

  it('restores the sign-in fields after the popup closes', async () => {
    const { unmount } = render(<App />);
    fireEvent.change(await screen.findByLabelText('Username'), {
      target: { value: 'ReaDer' },
    });
    fireEvent.change(screen.getByLabelText('Password'), {
      target: { value: 'horses' },
    });

    await vi.waitFor(async () => {
      expect(await accountDraftItem.getValue()).toEqual({
        form: 'sign-in',
        username: 'reader',
        email: '',
        password: 'horses',
        confirmPassword: '',
      });
    });

    unmount();
    render(<App />);

    expect(await screen.findByRole('button', { name: 'Sign in' })).toBeTruthy();
    expect(screen.getByLabelText('Username')).toHaveProperty('value', 'reader');
    expect(screen.getByLabelText('Password')).toHaveProperty('value', 'horses');
    expect(screen.queryByLabelText('Email')).toBeNull();
  });

  it('does not submit a sign-up when the passwords differ', async () => {
    const sendMessage = vi.spyOn(browser.runtime, 'sendMessage');

    render(<App />);
    fireEvent.click(
      await screen.findByRole('button', { name: 'Create account' }),
    );
    fireEvent.change(screen.getByLabelText('Username'), {
      target: { value: 'reader' },
    });
    fireEvent.change(screen.getByLabelText('Email'), {
      target: { value: 'reader@example.com' },
    });
    fireEvent.change(screen.getByLabelText('Password'), {
      target: { value: 'correct horse' },
    });
    fireEvent.change(screen.getByLabelText('Confirm password'), {
      target: { value: 'other horse!' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Create account' }));

    const error = await screen.findByText('Those passwords do not match.');
    expect(error).toBeTruthy();
    await vi.waitFor(() => {
      expect(HTMLElement.prototype.scrollIntoView).toHaveBeenCalled();
      expect(
        vi.mocked(HTMLElement.prototype.scrollIntoView).mock.instances,
      ).toContain(error);
    });
    expect(sendMessage).not.toHaveBeenCalledWith(
      expect.objectContaining({ type: 'authSignUp' }),
    );
  });

  it('shows an error when the password is rejected', async () => {
    const sendMessage = vi.spyOn(browser.runtime, 'sendMessage');
    sendMessage.mockImplementation(async (message: unknown) => {
      if (
        typeof message === 'object' &&
        message !== null &&
        'type' in message &&
        message.type === 'authSignIn'
      ) {
        return { ok: false, error: 'invalid_credentials' };
      }
      return null;
    });

    render(<App />);
    fireEvent.change(await screen.findByLabelText('Username'), {
      target: { value: 'reader' },
    });
    fireEvent.change(screen.getByLabelText('Password'), {
      target: { value: 'wrong horse!!' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));

    const error = await screen.findByText(
      'That username or password is wrong.',
    );
    expect(error).toBeTruthy();
    await vi.waitFor(() => {
      expect(HTMLElement.prototype.scrollIntoView).toHaveBeenCalled();
      expect(
        vi.mocked(HTMLElement.prototype.scrollIntoView).mock.instances,
      ).toContain(error);
    });
  });
});
