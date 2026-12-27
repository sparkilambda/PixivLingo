import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { fakeBrowser } from 'wxt/testing/fake-browser';
import { browser } from 'wxt/browser';
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
  type MockInstance,
} from 'vitest';
import {
  accountDraftItem,
  languagesItem,
  modeItem,
  sessionItem,
} from '../../lib/storage';
import App from './App';

function radio(name: string): HTMLInputElement {
  return screen.getByRole('radio', { name });
}

async function addLanguage(query: string, option: RegExp): Promise<void> {
  const search = await screen.findByRole('combobox', {
    name: 'Add a language',
  });
  fireEvent.focus(search);
  fireEvent.change(search, { target: { value: query } });
  fireEvent.mouseDown(await screen.findByRole('option', { name: option }));
}

describe('App', () => {
  let scrollIntoView: MockInstance<HTMLElement['scrollIntoView']>;

  beforeEach(() => {
    fakeBrowser.reset();
    vi.spyOn(browser.runtime, 'sendMessage').mockResolvedValue(undefined);
    scrollIntoView = vi
      .spyOn(HTMLElement.prototype, 'scrollIntoView')
      .mockImplementation(() => undefined);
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

  it('shows the decorative icon in the header', async () => {
    render(<App />);
    await screen.findByRole('radio', { name: 'Disabled' });
    expect(screen.getByRole('heading', { name: 'PixivLingo' })).toBeTruthy();

    const icon = document.querySelector('img');
    expect(icon).toBeInstanceOf(HTMLImageElement);
    if (!(icon instanceof HTMLImageElement)) {
      throw new Error('missing header icon');
    }
    expect(icon.getAttribute('src')).toBe('/icon/128.png');
    expect(icon.getAttribute('alt')).toBe('');
  });

  it('shows Mode, Languages, and Account sections', async () => {
    render(<App />);

    await screen.findByRole('radio', { name: 'Disabled' });
    expect(screen.getByRole('group', { name: 'Mode' })).toBeTruthy();
    expect(screen.getByRole('group', { name: 'Languages' })).toBeTruthy();
    expect(screen.getByRole('group', { name: 'Account' })).toBeTruthy();
    expect(
      screen.queryByRole('checkbox', { name: 'Debug overlay' }),
    ).toBeNull();
  });

  it('shows Translation and English when nothing is stored', async () => {
    render(<App />);

    await screen.findByRole('radio', { name: 'Translation' });
    expect(radio('Translation').checked).toBe(true);
    expect(screen.getAllByText('English').length).toBeGreaterThan(0);
    expect(
      screen.getByRole('button', { name: 'Remove English' }),
    ).toHaveProperty('disabled', true);
  });

  it('persists a mode and language change', async () => {
    render(<App />);

    fireEvent.click(await screen.findByRole('radio', { name: 'Study' }));
    await addLanguage('port', /Português/i);

    await vi.waitFor(async () => {
      expect(await modeItem.getValue()).toBe('study');
      expect(await languagesItem.getValue()).toEqual(['en', 'pt']);
    });
  });

  it('filters the language search and adds a match', async () => {
    render(<App />);

    const search = await screen.findByRole('combobox', {
      name: 'Add a language',
    });
    fireEvent.focus(search);
    fireEvent.change(search, { target: { value: 'French' } });

    expect(screen.getByRole('option', { name: /Français/i })).toBeTruthy();
    expect(screen.queryByRole('option', { name: /Deutsch/i })).toBeNull();

    fireEvent.keyDown(search, { key: 'Enter' });
    await vi.waitFor(async () => {
      expect(await languagesItem.getValue()).toEqual(['en', 'fr']);
    });
  });

  it('keeps the last language and can remove another', async () => {
    await languagesItem.setValue(['en', 'pt']);
    render(<App />);

    fireEvent.click(
      await screen.findByRole('button', { name: 'Remove Português' }),
    );
    await vi.waitFor(async () => {
      expect(await languagesItem.getValue()).toEqual(['en']);
    });
    expect(
      screen.getByRole('button', { name: 'Remove English' }),
    ).toHaveProperty('disabled', true);
  });

  it('does not show Up or Down buttons', async () => {
    await languagesItem.setValue(['en', 'pt']);
    render(<App />);

    await screen.findByRole('button', { name: 'Drag English' });
    expect(screen.queryByRole('button', { name: /Move / })).toBeNull();
  });

  it('reorders languages with the drag handle arrow keys', async () => {
    await languagesItem.setValue(['en', 'pt']);
    render(<App />);

    fireEvent.keyDown(
      await screen.findByRole('button', { name: 'Drag Português' }),
      { key: 'ArrowUp' },
    );

    await vi.waitFor(async () => {
      expect(await languagesItem.getValue()).toEqual(['pt', 'en']);
    });
  });

  it('reorders languages with a pointer drag', async () => {
    await languagesItem.setValue(['en', 'pt']);
    render(<App />);

    const english = await screen.findByRole('button', {
      name: 'Drag English',
    });
    const list = document.querySelector('ol');
    expect(list).toBeInstanceOf(HTMLElement);
    if (!(list instanceof HTMLElement)) {
      throw new Error('missing language list');
    }
    vi.spyOn(list, 'getBoundingClientRect').mockReturnValue({
      x: 16,
      y: 0,
      top: 0,
      bottom: 84,
      left: 16,
      right: 216,
      width: 200,
      height: 84,
      toJSON() {
        return {};
      },
    });
    const rows = document.querySelectorAll<HTMLElement>('[data-language-row]');
    rows.forEach((row, index) => {
      vi.spyOn(row, 'getBoundingClientRect').mockReturnValue({
        x: 16,
        y: index * 44,
        top: index * 44,
        bottom: index * 44 + 40,
        left: 16,
        right: 216,
        width: 200,
        height: 40,
        toJSON() {
          return {};
        },
      });
    });

    fireEvent.pointerDown(english, {
      pointerId: 1,
      clientX: 28,
      clientY: 10,
    });
    fireEvent.pointerMove(window, {
      pointerId: 1,
      clientX: 180,
      clientY: 70,
    });

    const floating = document.body.querySelector('.fixed');
    expect(floating).toBeInstanceOf(HTMLElement);
    if (!(floating instanceof HTMLElement)) {
      throw new Error('missing drag preview');
    }
    expect(floating.style.left).toBe('24px');
    expect(floating.style.top).toBe('44px');
    expect(await languagesItem.getValue()).toEqual(['en', 'pt']);

    fireEvent.pointerUp(window, { pointerId: 1, clientY: 70 });

    await vi.waitFor(async () => {
      expect(await languagesItem.getValue()).toEqual(['pt', 'en']);
    });
    expect(document.body.querySelector('.fixed')).toBeNull();
  });

  it('shows the last stored mode and languages after a remount', async () => {
    await modeItem.setValue('translation');
    await languagesItem.setValue(['es', 'pt']);

    const { unmount } = render(<App />);
    await screen.findByRole('radio', { name: 'Translation' });
    expect(radio('Translation').checked).toBe(true);
    expect(screen.getByText('Español')).toBeTruthy();
    expect(screen.getByText('Português')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Remove English' })).toBeNull();

    unmount();
    render(<App />);

    await screen.findByRole('radio', { name: 'Translation' });
    expect(radio('Translation').checked).toBe(true);
    expect(screen.getByText('Español')).toBeTruthy();
    expect(screen.getByText('Português')).toBeTruthy();
  });

  it('does not show a data source control', async () => {
    render(<App />);

    await screen.findByRole('radio', { name: 'Disabled' });
    expect(screen.queryByRole('group', { name: 'Data source' })).toBeNull();
    expect(screen.queryByRole('radio', { name: 'Mock' })).toBeNull();
    expect(screen.queryByRole('radio', { name: 'Remote' })).toBeNull();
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
    // The Promise overload is the one the popup awaits.
    // eslint-disable-next-line @typescript-eslint/no-misused-promises -- mockImplementation is typed from the callback overload
    sendMessage.mockImplementation((message: unknown) => {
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
    sendMessage.mockImplementation((message: unknown) => {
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

  it('opens Browse from the popup', async () => {
    const create = vi.spyOn(browser.tabs, 'create');
    render(<App />);
    fireEvent.click(await screen.findByRole('button', { name: 'Browse' }));
    expect(create).toHaveBeenCalledWith({
      url: `${browser.runtime.getURL('')}browse.html`,
    });
  });

  it('opens My profile for the signed-in user', async () => {
    await sessionItem.setValue({
      token: 'session-token',
      userId: 'user-1',
      username: 'reader',
      email: 'reader@example.com',
      expiresAt: '2027-01-19T00:00:00.000Z',
      role: 'user',
    });
    const sendMessage = vi.spyOn(browser.runtime, 'sendMessage');
    // The Promise overload is the one the popup awaits.
    // eslint-disable-next-line @typescript-eslint/no-misused-promises -- mockImplementation is typed from the callback overload
    sendMessage.mockImplementation(() =>
      Promise.resolve({
        userId: 'user-1',
        username: 'reader',
        email: 'reader@example.com',
        expiresAt: '2027-01-19T00:00:00.000Z',
        role: 'user',
      }),
    );
    const create = vi.spyOn(browser.tabs, 'create');

    render(<App />);
    fireEvent.click(await screen.findByRole('button', { name: 'My profile' }));

    expect(create).toHaveBeenCalledWith({
      url: `${browser.runtime.getURL('')}profile.html?user=user-1`,
    });
    expect(screen.queryByRole('button', { name: 'Moderation' })).toBeNull();
  });

  it('opens Moderation for a remote moderator', async () => {
    await sessionItem.setValue({
      token: 'session-token',
      userId: 'user-mod',
      username: 'mod',
      email: 'mod@example.com',
      expiresAt: '2027-01-19T00:00:00.000Z',
      role: 'moderator',
    });
    const sendMessage = vi.spyOn(browser.runtime, 'sendMessage');
    // The Promise overload is the one the popup awaits.
    // eslint-disable-next-line @typescript-eslint/no-misused-promises -- mockImplementation is typed from the callback overload
    sendMessage.mockImplementation(() =>
      Promise.resolve({
        userId: 'user-mod',
        username: 'mod',
        email: 'mod@example.com',
        expiresAt: '2027-01-19T00:00:00.000Z',
        role: 'moderator',
      }),
    );
    const create = vi.spyOn(browser.tabs, 'create');

    render(<App source="remote" />);
    fireEvent.click(await screen.findByRole('button', { name: 'Moderation' }));

    expect(create).toHaveBeenCalledWith({
      url: `${browser.runtime.getURL('')}moderation.html`,
    });
  });

  it('hides Moderation from a mock moderator session', async () => {
    await sessionItem.setValue({
      token: 'session-token',
      userId: 'user-mod',
      username: 'mod',
      email: 'mod@example.com',
      expiresAt: '2027-01-19T00:00:00.000Z',
      role: 'moderator',
    });
    const sendMessage = vi.spyOn(browser.runtime, 'sendMessage');
    // The Promise overload is the one the popup awaits.
    // eslint-disable-next-line @typescript-eslint/no-misused-promises -- mockImplementation is typed from the callback overload
    sendMessage.mockImplementation(() =>
      Promise.resolve({
        userId: 'user-mod',
        username: 'mod',
        email: 'mod@example.com',
        expiresAt: '2027-01-19T00:00:00.000Z',
        role: 'moderator',
      }),
    );

    render(<App source="mock" />);
    expect(
      await screen.findByRole('button', { name: 'My profile' }),
    ).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Moderation' })).toBeNull();
  });

  it('creates an account from the sign-up form', async () => {
    const sendMessage = vi.spyOn(browser.runtime, 'sendMessage');
    sendMessage.mockImplementation((message: unknown) => {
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
      });
    });

    unmount();
    render(<App />);

    expect(await screen.findByLabelText('Email')).toHaveProperty(
      'value',
      'reader@example.com',
    );
    expect(screen.getByLabelText('Username')).toHaveProperty('value', 'reader');
    expect(screen.getByLabelText('Password')).toHaveProperty('value', '');
    expect(screen.getByLabelText('Confirm password')).toHaveProperty(
      'value',
      '',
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
      });
    });

    unmount();
    render(<App />);

    expect(await screen.findByRole('button', { name: 'Sign in' })).toBeTruthy();
    expect(screen.getByLabelText('Username')).toHaveProperty('value', 'reader');
    expect(screen.getByLabelText('Password')).toHaveProperty('value', '');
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
      expect(scrollIntoView).toHaveBeenCalled();
      expect(scrollIntoView.mock.instances).toContain(error);
    });
    expect(sendMessage).not.toHaveBeenCalledWith(
      expect.objectContaining({ type: 'authSignUp' }),
    );
  });

  it('shows an error when the password is rejected', async () => {
    const sendMessage = vi.spyOn(browser.runtime, 'sendMessage');
    sendMessage.mockImplementation((message: unknown) => {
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
      expect(scrollIntoView).toHaveBeenCalled();
      expect(scrollIntoView.mock.instances).toContain(error);
    });
  });
});
