import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react';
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
  counts: {
    regions: 1,
    translations: 2,
    followers: 3,
    following: 4,
  },
  achievements: [
    {
      id: 'translations',
      level: 1,
      history: [
        {
          level: 1,
          unlockedAt: '2026-12-20T00:00:00.000Z',
          illustId: '111',
        },
      ],
    },
    {
      id: 'regions',
      level: 1,
      history: [
        {
          level: 1,
          unlockedAt: '2026-12-19T00:00:00.000Z',
          illustId: '111',
        },
      ],
    },
  ],
  tags: [],
  viewerFollows: null,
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

const emptyWorks = {
  ok: true as const,
  value: { entries: [], nextCursor: null },
};

function setSearch(search: string): void {
  window.history.replaceState({}, '', `/profile.html${search}`);
}

function isMessage(
  message: unknown,
  type: string,
): message is { type: string } {
  return (
    typeof message === 'object' &&
    message !== null &&
    'type' in message &&
    message.type === type
  );
}

function session(userId: string, username: string, role: 'user' | 'moderator') {
  return {
    userId,
    username,
    email: `${username}@example.com`,
    expiresAt: '2027-01-01T00:00:00.000Z',
    role,
  };
}

describe('Profile App', () => {
  beforeEach(() => {
    fakeBrowser.reset();
    setSearch('?user=user-1');
    vi.stubGlobal('IntersectionObserver', undefined);
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it('shows the mock profile for the local user', async () => {
    setSearch('?user=you');
    const sendMessage = vi.spyOn(browser.runtime, 'sendMessage');
    // The Promise overload is the one the profile page awaits.
    // eslint-disable-next-line @typescript-eslint/no-misused-promises -- mockImplementation is typed from the callback overload
    sendMessage.mockImplementation((message: unknown) => {
      if (isMessage(message, 'listProfileWorks')) {
        return Promise.resolve(emptyWorks);
      }
      return Promise.resolve({
        ok: true,
        value: {
          id: 'you',
          username: 'you',
          displayName: null,
          role: 'user',
          joinedAt: null,
          counts: {
            regions: 1,
            translations: 0,
            followers: 0,
            following: 0,
          },
          achievements: [
            {
              id: 'regions',
              level: 1,
              history: [
                {
                  level: 1,
                  unlockedAt: '2026-12-26T00:00:00.000Z',
                  illustId: '111',
                },
              ],
            },
          ],
          tags: [],
          viewerFollows: null,
          restriction: null,
          bio: null,
          links: [],
          visibility: 'private',
          hideActivity: false,
          activityHidden: false,
          activity: [],
        },
      });
    });

    render(<App source="mock" />);

    expect(await screen.findByRole('heading', { name: 'you' })).toBeTruthy();
    expect(screen.getByText('@you')).toBeTruthy();
    expect(screen.getByText('Local mock account')).toBeTruthy();
    expect(screen.getByText('1 region')).toBeTruthy();
    expect(screen.getByText('0 followers')).toBeTruthy();
    expect(screen.getByText('0 following')).toBeTruthy();
    expect(
      screen.getByRole('button', { name: 'Region finder, level 1' }),
    ).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Edit profile' })).toBeTruthy();
    expect(screen.queryByLabelText('Display name')).toBeNull();
    expect(screen.queryByRole('heading', { name: 'Edit profile' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Ban' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Follow' })).toBeNull();
  });

  it('lets a signed-out visitor open a public profile', async () => {
    const sendMessage = vi.spyOn(browser.runtime, 'sendMessage');
    // The Promise overload is the one the profile page awaits.
    // eslint-disable-next-line @typescript-eslint/no-misused-promises -- mockImplementation is typed from the callback overload
    sendMessage.mockImplementation((message: unknown) => {
      if (isMessage(message, 'authGetSession')) {
        return Promise.resolve(null);
      }
      if (isMessage(message, 'listProfileWorks')) {
        return Promise.resolve(emptyWorks);
      }
      return Promise.resolve({
        ok: true,
        value: {
          ...ownProfile,
          visibility: 'public',
          bio: 'Draws cats.',
          links: [{ url: 'https://x.com/reader', platform: 'x' }],
        },
      });
    });

    render(<App source="remote" />);

    expect(await screen.findByRole('heading', { name: 'reader' })).toBeTruthy();
    expect(screen.getByText('Draws cats.')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'X' })).toHaveProperty(
      'href',
      'https://x.com/reader',
    );
    expect(screen.queryByText('https://x.com/reader')).toBeNull();
    expect(screen.queryByLabelText('Display name')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Edit profile' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Follow' })).toBeNull();
  });

  it('shows profile link names in one row', async () => {
    const sendMessage = vi.spyOn(browser.runtime, 'sendMessage');
    // The Promise overload is the one the profile page awaits.
    // eslint-disable-next-line @typescript-eslint/no-misused-promises -- mockImplementation is typed from the callback overload
    sendMessage.mockImplementation((message: unknown) => {
      if (isMessage(message, 'authGetSession')) {
        return Promise.resolve(null);
      }
      if (isMessage(message, 'listProfileWorks')) {
        return Promise.resolve(emptyWorks);
      }
      return Promise.resolve({
        ok: true,
        value: {
          ...ownProfile,
          visibility: 'public',
          links: [
            { url: 'https://x.com/one', platform: 'x' },
            { url: 'https://x.com/two', platform: 'x' },
            { url: 'https://www.youtube.com/@Studio', platform: 'youtube' },
            { url: 'https://example.com/', platform: null },
          ],
        },
      });
    });

    render(<App source="remote" />);

    expect(await screen.findByRole('heading', { name: 'reader' })).toBeTruthy();
    const links = screen.getAllByRole('link').filter((node) => {
      const href = node.getAttribute('href') ?? '';
      return (
        href.startsWith('https://x.com/') ||
        href.startsWith('https://www.youtube.com/') ||
        href.startsWith('https://example.com/')
      );
    });
    expect(links.map((node) => node.textContent)).toEqual([
      'X',
      'X',
      'YouTube',
      'example.com',
    ]);
  });

  it('shows a private profile', async () => {
    const sendMessage = vi.spyOn(browser.runtime, 'sendMessage');
    // The Promise overload is the one the profile page awaits.
    // eslint-disable-next-line @typescript-eslint/no-misused-promises -- mockImplementation is typed from the callback overload
    sendMessage.mockImplementation((message: unknown) => {
      if (isMessage(message, 'authGetSession')) {
        return Promise.resolve(session('user-2', 'other', 'user'));
      }
      return Promise.resolve({ ok: false, error: 'private' });
    });

    render(<App source="remote" />);

    expect(await screen.findByText('This profile is private.')).toBeTruthy();
  });

  it('hides activity and works when the profile asks for that', async () => {
    const sendMessage = vi.spyOn(browser.runtime, 'sendMessage');
    // The Promise overload is the one the profile page awaits.
    // eslint-disable-next-line @typescript-eslint/no-misused-promises -- mockImplementation is typed from the callback overload
    sendMessage.mockImplementation((message: unknown) => {
      if (isMessage(message, 'authGetSession')) {
        return Promise.resolve(null);
      }
      return Promise.resolve({
        ok: true,
        value: {
          ...ownProfile,
          visibility: 'public',
          hideActivity: true,
          activityHidden: true,
          activity: [],
        },
      });
    });

    render(<App source="remote" />);

    expect(await screen.findByRole('heading', { name: 'reader' })).toBeTruthy();
    expect(
      screen.getByText('Activity and translated works are hidden.'),
    ).toBeTruthy();
    expect(
      screen.queryByRole('heading', { name: 'Recent activity' }),
    ).toBeNull();
    expect(
      screen.queryByRole('heading', { name: 'Translated works' }),
    ).toBeNull();
    expect(sendMessage).not.toHaveBeenCalledWith(
      expect.objectContaining({ type: 'listProfileWorks' }),
    );
  });

  it('opens an achievement card with title, description, and history', async () => {
    const sendMessage = vi.spyOn(browser.runtime, 'sendMessage');
    // The Promise overload is the one the profile page awaits.
    // eslint-disable-next-line @typescript-eslint/no-misused-promises -- mockImplementation is typed from the callback overload
    sendMessage.mockImplementation((message: unknown) => {
      if (isMessage(message, 'authGetSession')) {
        return Promise.resolve(null);
      }
      if (isMessage(message, 'listProfileWorks')) {
        return Promise.resolve(emptyWorks);
      }
      return Promise.resolve({
        ok: true,
        value: { ...ownProfile, visibility: 'public' },
      });
    });

    render(<App source="remote" />);

    const badge = await screen.findByRole('button', {
      name: 'Translator, level 1',
    });
    fireEvent.focus(badge);
    const card = screen.getByRole('tooltip');
    expect(within(card).getByText(/Translator/)).toBeTruthy();
    expect(within(card).getByText('Added translations.')).toBeTruthy();
    expect(within(card).getByText(/Level 1 unlocked on/)).toBeTruthy();
    expect(
      within(card).getByRole('link', { name: 'Artwork 111' }),
    ).toBeTruthy();
  });

  it('shows the moderator tag next to the name', async () => {
    const sendMessage = vi.spyOn(browser.runtime, 'sendMessage');
    // The Promise overload is the one the profile page awaits.
    // eslint-disable-next-line @typescript-eslint/no-misused-promises -- mockImplementation is typed from the callback overload
    sendMessage.mockImplementation((message: unknown) => {
      if (isMessage(message, 'authGetSession')) {
        return Promise.resolve(null);
      }
      if (isMessage(message, 'listProfileWorks')) {
        return Promise.resolve(emptyWorks);
      }
      return Promise.resolve({
        ok: true,
        value: {
          ...ownProfile,
          role: 'moderator',
          visibility: 'public',
          tags: ['moderator'],
        },
      });
    });

    render(<App source="remote" />);

    expect(await screen.findByText('Moderator')).toBeTruthy();
    expect(
      screen.getByRole('button', { name: 'Translator, level 1' }),
    ).toBeTruthy();
  });

  it('shows a missing profile', async () => {
    const sendMessage = vi.spyOn(browser.runtime, 'sendMessage');
    // The Promise overload is the one the profile page awaits.
    // eslint-disable-next-line @typescript-eslint/no-misused-promises -- mockImplementation is typed from the callback overload
    sendMessage.mockImplementation((message: unknown) => {
      if (isMessage(message, 'authGetSession')) {
        return Promise.resolve(session('user-mod', 'mod', 'moderator'));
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
      if (isMessage(message, 'authGetSession')) {
        return Promise.resolve(session('user-mod', 'mod', 'moderator'));
      }
      if (isMessage(message, 'restrictUser')) {
        return Promise.resolve({ ok: true });
      }
      if (isMessage(message, 'listProfileWorks')) {
        return Promise.resolve(emptyWorks);
      }
      return Promise.resolve({ ok: true, value: ownProfile });
    });

    render(<App source="remote" />);

    expect(await screen.findByRole('heading', { name: 'reader' })).toBeTruthy();
    expect(screen.queryByText('Moderator')).toBeNull();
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

  it('lets a signed-in user follow and unfollow another profile', async () => {
    let following = false;
    const sendMessage = vi.spyOn(browser.runtime, 'sendMessage');
    // The Promise overload is the one the profile page awaits.
    // eslint-disable-next-line @typescript-eslint/no-misused-promises -- mockImplementation is typed from the callback overload
    sendMessage.mockImplementation((message: unknown) => {
      if (isMessage(message, 'authGetSession')) {
        return Promise.resolve(session('user-2', 'other', 'user'));
      }
      if (isMessage(message, 'listProfileWorks')) {
        return Promise.resolve(emptyWorks);
      }
      if (isMessage(message, 'setFollow')) {
        following =
          typeof message === 'object' &&
          message !== null &&
          'follow' in message &&
          message.follow === true;
        return Promise.resolve({
          ok: true,
          value: { following: following ? 1 : 0, followers: following ? 1 : 0 },
        });
      }
      return Promise.resolve({
        ok: true,
        value: {
          ...ownProfile,
          visibility: 'public',
          viewerFollows: following,
          counts: {
            ...ownProfile.counts,
            followers: following ? 4 : 3,
          },
        },
      });
    });

    render(<App source="remote" />);

    expect(await screen.findByRole('button', { name: 'Follow' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Follow' }));
    await vi.waitFor(() => {
      expect(sendMessage).toHaveBeenCalledWith({
        type: 'setFollow',
        userId: 'user-1',
        follow: true,
      });
    });
    expect(
      await screen.findByRole('button', { name: 'Following' }),
    ).toBeTruthy();
    expect(screen.getByText('4 followers')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Following' }));
    await vi.waitFor(() => {
      expect(sendMessage).toHaveBeenCalledWith({
        type: 'setFollow',
        userId: 'user-1',
        follow: false,
      });
    });
    expect(await screen.findByRole('button', { name: 'Follow' })).toBeTruthy();
  });

  it('shows a follow error when the Worker refuses', async () => {
    const sendMessage = vi.spyOn(browser.runtime, 'sendMessage');
    // The Promise overload is the one the profile page awaits.
    // eslint-disable-next-line @typescript-eslint/no-misused-promises -- mockImplementation is typed from the callback overload
    sendMessage.mockImplementation((message: unknown) => {
      if (isMessage(message, 'authGetSession')) {
        return Promise.resolve(session('user-2', 'other', 'user'));
      }
      if (isMessage(message, 'listProfileWorks')) {
        return Promise.resolve(emptyWorks);
      }
      if (isMessage(message, 'setFollow')) {
        return Promise.resolve({ ok: false, error: 'too_many_follows' });
      }
      return Promise.resolve({
        ok: true,
        value: {
          ...ownProfile,
          visibility: 'public',
          viewerFollows: false,
        },
      });
    });

    render(<App source="remote" />);

    fireEvent.click(await screen.findByRole('button', { name: 'Follow' }));
    expect(
      await screen.findByText('You can follow at most 1,000 people.'),
    ).toBeTruthy();
  });

  it('shows Lift when the profile is already restricted', async () => {
    const sendMessage = vi.spyOn(browser.runtime, 'sendMessage');
    // The Promise overload is the one the profile page awaits.
    // eslint-disable-next-line @typescript-eslint/no-misused-promises -- mockImplementation is typed from the callback overload
    sendMessage.mockImplementation((message: unknown) => {
      if (isMessage(message, 'authGetSession')) {
        return Promise.resolve(session('user-mod', 'mod', 'moderator'));
      }
      if (isMessage(message, 'listProfileWorks')) {
        return Promise.resolve(emptyWorks);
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
      if (isMessage(message, 'authGetSession')) {
        return Promise.resolve(session('user-mod', 'mod', 'moderator'));
      }
      if (isMessage(message, 'listProfileWorks')) {
        return Promise.resolve(emptyWorks);
      }
      return Promise.resolve({
        ok: true,
        value: {
          ...ownProfile,
          id: 'user-mod',
          username: 'mod',
          role: 'moderator',
          moderation: { deleted: [], restrictions: [] },
        },
      });
    });

    render(<App source="remote" />);

    expect(await screen.findByRole('heading', { name: 'mod' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Ban' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Lift' })).toBeNull();
    expect(
      screen.queryByRole('button', { name: 'Clear bio and links' }),
    ).toBeNull();
    expect(screen.getByRole('button', { name: 'Edit profile' })).toBeTruthy();
    expect(screen.queryByLabelText('Display name')).toBeNull();
  });

  it('lets the owner save a display name', async () => {
    let savedName: string | null = null;
    const sendMessage = vi.spyOn(browser.runtime, 'sendMessage');
    // The Promise overload is the one the profile page awaits.
    // eslint-disable-next-line @typescript-eslint/no-misused-promises -- mockImplementation is typed from the callback overload
    sendMessage.mockImplementation((message: unknown) => {
      if (isMessage(message, 'authGetSession')) {
        return Promise.resolve(session('user-1', 'reader', 'user'));
      }
      if (isMessage(message, 'setDisplayName')) {
        savedName = 'Public Name';
        return Promise.resolve({
          ok: true,
          value: { displayName: 'Public Name' },
        });
      }
      if (isMessage(message, 'listProfileWorks')) {
        return Promise.resolve(emptyWorks);
      }
      return Promise.resolve({
        ok: true,
        value: { ...ownProfile, displayName: savedName },
      });
    });

    render(<App source="remote" />);

    fireEvent.click(
      await screen.findByRole('button', { name: 'Edit profile' }),
    );
    const input = await screen.findByLabelText('Display name');
    fireEvent.change(input, { target: { value: 'Public Name' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save profile' }));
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
      if (isMessage(message, 'authGetSession')) {
        return Promise.resolve(session('user-1', 'reader', 'user'));
      }
      if (isMessage(message, 'setDisplayName')) {
        return Promise.resolve({ ok: false, error: 'taken' });
      }
      if (isMessage(message, 'listProfileWorks')) {
        return Promise.resolve(emptyWorks);
      }
      return Promise.resolve({ ok: true, value: ownProfile });
    });

    render(<App source="remote" />);

    fireEvent.click(
      await screen.findByRole('button', { name: 'Edit profile' }),
    );
    fireEvent.change(await screen.findByLabelText('Display name'), {
      target: { value: 'Taken Name' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save profile' }));
    expect(await screen.findByText('That display name is taken.')).toBeTruthy();
  });

  it('lets the owner add a reformatted X link and save the profile', async () => {
    let saved: UserProfile = { ...ownProfile };
    const sendMessage = vi.spyOn(browser.runtime, 'sendMessage');
    // The Promise overload is the one the profile page awaits.
    // eslint-disable-next-line @typescript-eslint/no-misused-promises -- mockImplementation is typed from the callback overload
    sendMessage.mockImplementation((message: unknown) => {
      if (isMessage(message, 'authGetSession')) {
        return Promise.resolve(session('user-1', 'reader', 'user'));
      }
      if (isMessage(message, 'listProfileWorks')) {
        return Promise.resolve(emptyWorks);
      }
      if (isMessage(message, 'updateProfile')) {
        saved = {
          ...ownProfile,
          bio: 'Draws cats.',
          links: [{ url: 'https://x.com/Example_1', platform: 'x' }],
          visibility: 'public',
        };
        return Promise.resolve({ ok: true, value: saved });
      }
      return Promise.resolve({ ok: true, value: saved });
    });

    render(<App source="remote" />);

    fireEvent.click(
      await screen.findByRole('button', { name: 'Edit profile' }),
    );
    fireEvent.change(await screen.findByLabelText('Bio'), {
      target: { value: 'Draws cats.' },
    });
    fireEvent.change(screen.getByLabelText('Add a link'), {
      target: { value: 'https://twitter.com/Example_1?s=20' },
    });
    fireEvent.keyDown(screen.getByLabelText('Add a link'), { key: 'Enter' });
    expect(screen.getByText(/https:\/\/x.com\/Example_1/)).toBeTruthy();
    expect(sendMessage).not.toHaveBeenCalledWith(
      expect.objectContaining({ type: 'updateProfile' }),
    );
    expect(screen.queryByRole('button', { name: 'Move up' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Drag X' })).toBeTruthy();
    fireEvent.click(screen.getByLabelText('Public profile'));
    fireEvent.click(screen.getByRole('button', { name: 'Save profile' }));
    await vi.waitFor(() => {
      expect(sendMessage).toHaveBeenCalledWith({
        type: 'updateProfile',
        changes: {
          bio: 'Draws cats.',
          links: ['https://x.com/Example_1'],
          visibility: 'public',
          hideActivity: false,
        },
      });
    });
  });

  it('shows translated works with the R-18 placeholder', async () => {
    const sendMessage = vi.spyOn(browser.runtime, 'sendMessage');
    // The Promise overload is the one the profile page awaits.
    // eslint-disable-next-line @typescript-eslint/no-misused-promises -- mockImplementation is typed from the callback overload
    sendMessage.mockImplementation((message: unknown) => {
      if (isMessage(message, 'authGetSession')) {
        return Promise.resolve(null);
      }
      if (isMessage(message, 'listProfileWorks')) {
        return Promise.resolve({
          ok: true,
          value: {
            entries: [
              {
                illustId: '127177883',
                post: {
                  title: 'Fixture placeholder',
                  artistName: 'Fixture artist C',
                  artistId: '42',
                  r18: true,
                },
                languages: ['en'],
                lastTranslatedAt: '2026-12-20T00:00:00.000Z',
              },
            ],
            nextCursor: null,
          },
        });
      }
      return Promise.resolve({
        ok: true,
        value: { ...ownProfile, visibility: 'public' },
      });
    });

    render(<App source="remote" />);

    expect(
      await screen.findByRole('link', { name: 'Fixture placeholder' }),
    ).toBeTruthy();
    expect(screen.getByTestId('r18-placeholder')).toBeTruthy();
  });

  it('shows moderator lists and can clear another user bio and links', async () => {
    const sendMessage = vi.spyOn(browser.runtime, 'sendMessage');
    // The Promise overload is the one the profile page awaits.
    // eslint-disable-next-line @typescript-eslint/no-misused-promises -- mockImplementation is typed from the callback overload
    sendMessage.mockImplementation((message: unknown) => {
      if (isMessage(message, 'authGetSession')) {
        return Promise.resolve(session('user-mod', 'mod', 'moderator'));
      }
      if (isMessage(message, 'listProfileWorks')) {
        return Promise.resolve(emptyWorks);
      }
      if (isMessage(message, 'clearProfile')) {
        return Promise.resolve({ ok: true });
      }
      return Promise.resolve({
        ok: true,
        value: {
          ...ownProfile,
          bio: 'Spam site',
          links: [{ url: 'https://example.com/', platform: null }],
          moderation: {
            deleted: [
              {
                kind: 'translation',
                id: 'c-del',
                illustId: '111',
                text: 'Removed text',
                deletedAt: '2026-12-21T00:00:00.000Z',
                deletedBy: 'Author',
              },
            ],
            restrictions: [
              {
                action: 'timeout',
                until: '2026-12-22T00:00:00.000Z',
                createdAt: '2026-12-21T00:00:00.000Z',
                moderator: { id: 'user-mod', name: 'mod' },
              },
            ],
          },
        },
      });
    });

    render(<App source="remote" />);

    expect(await screen.findByText('Removed text')).toBeTruthy();
    expect(screen.getByText('Author')).toBeTruthy();
    expect(screen.getByText('Time out')).toBeTruthy();
    fireEvent.click(
      screen.getByRole('button', { name: 'Clear bio and links' }),
    );
    await vi.waitFor(() => {
      expect(sendMessage).toHaveBeenCalledWith({
        type: 'clearProfile',
        userId: 'user-1',
      });
    });
  });
});
