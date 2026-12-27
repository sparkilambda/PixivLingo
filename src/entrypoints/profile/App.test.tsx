import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { fakeBrowser } from 'wxt/testing/fake-browser';
import { browser } from 'wxt/browser';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { UserProfile } from '../../lib/types';
import App from './App';

const ownProfile: UserProfile = {
  id: 'user-1',
  username: 'reader',
  displayName: null,
  role: 'user',
  joinedAt: '2026-01-01T00:00:00.000Z',
  counts: { regions: 1, translations: 2 },
  restriction: null,
  bio: null,
  links: [],
  visibility: 'private',
  hideActivity: false,
  activityHidden: false,
  activity: [
    {
      kind: 'translation',
      id: 'c1',
      illustId: '111',
      regionId: 'r1',
      language: 'en',
      text: 'Hello there',
      createdAt: '2026-12-20T00:00:00.000Z',
    },
  ],
};

function setSearch(search: string): void {
  window.history.replaceState({}, '', `/profile.html${search}`);
}

describe('Profile App', () => {
  beforeEach(() => {
    fakeBrowser.reset();
    setSearch('?user=user-1');
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  });

  it('shows the mock profile for the local user', async () => {
    setSearch('?user=you');
    const sendMessage = vi.spyOn(browser.runtime, 'sendMessage');
    // The Promise overload is the one the profile page awaits.
    // eslint-disable-next-line @typescript-eslint/no-misused-promises -- mockImplementation is typed from the callback overload
    sendMessage.mockImplementation(() =>
      Promise.resolve({
        ok: true,
        value: {
          id: 'you',
          username: 'you',
          displayName: null,
          role: 'user',
          joinedAt: null,
          counts: { regions: 1, translations: 0 },
          restriction: null,
          bio: null,
          links: [],
          visibility: 'private',
          hideActivity: false,
          activityHidden: false,
          activity: [],
        },
      }),
    );

    render(<App source="mock" />);

    expect(await screen.findByRole('heading', { name: 'you' })).toBeTruthy();
    expect(screen.getByText('@you')).toBeTruthy();
    expect(screen.getByText('Local mock account')).toBeTruthy();
    expect(screen.getByText('1 region')).toBeTruthy();
    expect(screen.getByLabelText('Display name')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Ban' })).toBeNull();
  });

  it('asks a signed-out remote viewer to sign in', async () => {
    const sendMessage = vi.spyOn(browser.runtime, 'sendMessage');
    // The Promise overload is the one the profile page awaits.
    // eslint-disable-next-line @typescript-eslint/no-misused-promises -- mockImplementation is typed from the callback overload
    sendMessage.mockImplementation(() => Promise.resolve(null));

    render(<App source="remote" />);

    expect(
      await screen.findByText(
        'Sign in from the PixivLingo popup to view this profile.',
      ),
    ).toBeTruthy();
  });

  it('shows a forbidden profile', async () => {
    const sendMessage = vi.spyOn(browser.runtime, 'sendMessage');
    // The Promise overload is the one the profile page awaits.
    // eslint-disable-next-line @typescript-eslint/no-misused-promises -- mockImplementation is typed from the callback overload
    sendMessage.mockImplementation((message: unknown) => {
      if (
        typeof message === 'object' &&
        message !== null &&
        'type' in message &&
        message.type === 'authGetSession'
      ) {
        return Promise.resolve({
          userId: 'user-2',
          username: 'other',
          email: 'other@example.com',
          expiresAt: '2027-01-01T00:00:00.000Z',
          role: 'user',
        });
      }
      return Promise.resolve({ ok: false, error: 'forbidden' });
    });

    render(<App source="remote" />);

    expect(
      await screen.findByText('You cannot view this profile.'),
    ).toBeTruthy();
  });

  it('shows a missing profile', async () => {
    const sendMessage = vi.spyOn(browser.runtime, 'sendMessage');
    // The Promise overload is the one the profile page awaits.
    // eslint-disable-next-line @typescript-eslint/no-misused-promises -- mockImplementation is typed from the callback overload
    sendMessage.mockImplementation((message: unknown) => {
      if (
        typeof message === 'object' &&
        message !== null &&
        'type' in message &&
        message.type === 'authGetSession'
      ) {
        return Promise.resolve({
          userId: 'user-mod',
          username: 'mod',
          email: 'mod@example.com',
          expiresAt: '2027-01-01T00:00:00.000Z',
          role: 'moderator',
        });
      }
      return Promise.resolve({ ok: false, error: 'not_found' });
    });

    render(<App source="remote" />);

    expect(await screen.findByText('This profile was not found.')).toBeTruthy();
  });

  it('shows moderator restrict actions on another user', async () => {
    const sendMessage = vi.spyOn(browser.runtime, 'sendMessage');
    // The Promise overload is the one the profile page awaits.
    // eslint-disable-next-line @typescript-eslint/no-misused-promises -- mockImplementation is typed from the callback overload
    sendMessage.mockImplementation((message: unknown) => {
      if (
        typeof message === 'object' &&
        message !== null &&
        'type' in message &&
        message.type === 'authGetSession'
      ) {
        return Promise.resolve({
          userId: 'user-mod',
          username: 'mod',
          email: 'mod@example.com',
          expiresAt: '2027-01-01T00:00:00.000Z',
          role: 'moderator',
        });
      }
      if (
        typeof message === 'object' &&
        message !== null &&
        'type' in message &&
        message.type === 'restrictUser'
      ) {
        return Promise.resolve({ ok: true });
      }
      return Promise.resolve({ ok: true, value: ownProfile });
    });

    render(<App source="remote" />);

    expect(await screen.findByRole('heading', { name: 'reader' })).toBeTruthy();
    expect(screen.queryByLabelText('Display name')).toBeNull();
    expect(screen.getByRole('link', { name: 'Artwork 111' })).toHaveProperty(
      'href',
      'https://www.pixiv.net/artworks/111',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Ban' }));
    await vi.waitFor(() => {
      expect(sendMessage).toHaveBeenCalledWith({
        type: 'restrictUser',
        userId: 'user-1',
        kind: 'ban',
      });
    });
  });

  it('shows Lift when the profile is already restricted', async () => {
    const sendMessage = vi.spyOn(browser.runtime, 'sendMessage');
    // The Promise overload is the one the profile page awaits.
    // eslint-disable-next-line @typescript-eslint/no-misused-promises -- mockImplementation is typed from the callback overload
    sendMessage.mockImplementation((message: unknown) => {
      if (
        typeof message === 'object' &&
        message !== null &&
        'type' in message &&
        message.type === 'authGetSession'
      ) {
        return Promise.resolve({
          userId: 'user-mod',
          username: 'mod',
          email: 'mod@example.com',
          expiresAt: '2027-01-01T00:00:00.000Z',
          role: 'moderator',
        });
      }
      return Promise.resolve({
        ok: true,
        value: { ...ownProfile, restriction: { until: 'permanent' } },
      });
    });

    render(<App source="remote" />);

    expect(await screen.findByText('Banned')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Lift' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Ban' })).toBeNull();
  });

  it('hides moderator actions on the moderator own profile', async () => {
    setSearch('?user=user-mod');
    const sendMessage = vi.spyOn(browser.runtime, 'sendMessage');
    // The Promise overload is the one the profile page awaits.
    // eslint-disable-next-line @typescript-eslint/no-misused-promises -- mockImplementation is typed from the callback overload
    sendMessage.mockImplementation((message: unknown) => {
      if (
        typeof message === 'object' &&
        message !== null &&
        'type' in message &&
        message.type === 'authGetSession'
      ) {
        return Promise.resolve({
          userId: 'user-mod',
          username: 'mod',
          email: 'mod@example.com',
          expiresAt: '2027-01-01T00:00:00.000Z',
          role: 'moderator',
        });
      }
      return Promise.resolve({
        ok: true,
        value: {
          ...ownProfile,
          id: 'user-mod',
          username: 'mod',
          role: 'moderator',
        },
      });
    });

    render(<App source="remote" />);

    expect(await screen.findByRole('heading', { name: 'mod' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Ban' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Lift' })).toBeNull();
    expect(screen.getByLabelText('Display name')).toBeTruthy();
  });

  it('lets the owner save a display name', async () => {
    const sendMessage = vi.spyOn(browser.runtime, 'sendMessage');
    // The Promise overload is the one the profile page awaits.
    // eslint-disable-next-line @typescript-eslint/no-misused-promises -- mockImplementation is typed from the callback overload
    sendMessage.mockImplementation((message: unknown) => {
      if (
        typeof message === 'object' &&
        message !== null &&
        'type' in message &&
        message.type === 'authGetSession'
      ) {
        return Promise.resolve({
          userId: 'user-1',
          username: 'reader',
          email: 'reader@example.com',
          expiresAt: '2027-01-01T00:00:00.000Z',
          role: 'user',
        });
      }
      if (
        typeof message === 'object' &&
        message !== null &&
        'type' in message &&
        message.type === 'setDisplayName'
      ) {
        return Promise.resolve({
          ok: true,
          value: { displayName: 'Public Name' },
        });
      }
      return Promise.resolve({
        ok: true,
        value: { ...ownProfile, displayName: 'Public Name' },
      });
    });

    render(<App source="remote" />);

    const input = await screen.findByLabelText('Display name');
    fireEvent.change(input, { target: { value: 'Public Name' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await vi.waitFor(() => {
      expect(sendMessage).toHaveBeenCalledWith({
        type: 'setDisplayName',
        displayName: 'Public Name',
      });
    });
    expect(
      await screen.findByRole('heading', { name: 'Public Name' }),
    ).toBeTruthy();
    expect(screen.getByText('@reader')).toBeTruthy();
  });

  it('shows a taken display name error', async () => {
    const sendMessage = vi.spyOn(browser.runtime, 'sendMessage');
    // The Promise overload is the one the profile page awaits.
    // eslint-disable-next-line @typescript-eslint/no-misused-promises -- mockImplementation is typed from the callback overload
    sendMessage.mockImplementation((message: unknown) => {
      if (
        typeof message === 'object' &&
        message !== null &&
        'type' in message &&
        message.type === 'authGetSession'
      ) {
        return Promise.resolve({
          userId: 'user-1',
          username: 'reader',
          email: 'reader@example.com',
          expiresAt: '2027-01-01T00:00:00.000Z',
          role: 'user',
        });
      }
      if (
        typeof message === 'object' &&
        message !== null &&
        'type' in message &&
        message.type === 'setDisplayName'
      ) {
        return Promise.resolve({ ok: false, error: 'taken' });
      }
      return Promise.resolve({ ok: true, value: ownProfile });
    });

    render(<App source="remote" />);

    fireEvent.click(await screen.findByRole('button', { name: 'Save' }));
    expect(await screen.findByText('That display name is taken.')).toBeTruthy();
  });
});
