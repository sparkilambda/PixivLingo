import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { fakeBrowser } from 'wxt/testing/fake-browser';
import { browser } from 'wxt/browser';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ModerationLogEntry, Report } from '../../lib/types';
import App from './App';

const translationReport: Report = {
  id: 'report-1',
  kind: 'translation',
  reason: 'wrong',
  note: 'The meaning is off.',
  createdAt: '2026-12-20T00:00:00.000Z',
  reporter: { id: 'user-2', name: 'reader' },
  region: {
    id: 'r1',
    illustId: '111',
    pageIndex: 0,
    original: 'こんにちは',
    box: { x: 0.1, y: 0.2, width: 0.3, height: 0.15 },
    deleted: false,
    author: { id: 'user-3', name: 'author' },
  },
  candidate: {
    id: 'c1',
    language: 'en',
    text: 'Good evening',
    deleted: false,
    author: { id: 'user-4', name: 'translator' },
  },
  suggestedText: null,
  suggestedBox: null,
};

const editReport: Report = {
  id: 'report-2',
  kind: 'region_edit',
  reason: null,
  note: 'The box is too small.',
  createdAt: '2026-12-21T00:00:00.000Z',
  reporter: { id: 'user-2', name: 'reader' },
  region: {
    id: 'r1',
    illustId: '111',
    pageIndex: 0,
    original: 'こんにちは',
    box: { x: 0.1, y: 0.2, width: 0.3, height: 0.15 },
    deleted: false,
    author: { id: 'user-3', name: 'author' },
  },
  candidate: null,
  suggestedText: 'こんばんは',
  suggestedBox: { x: 0.12, y: 0.22, width: 0.4, height: 0.18 },
};

const logEntry: ModerationLogEntry = {
  id: 'action-1',
  action: 'dismiss_report',
  targetType: 'report',
  targetId: 'report-1',
  until: null,
  createdAt: '2026-12-22T00:00:00.000Z',
  actor: { id: 'user-mod', name: 'mod' },
  illustId: null,
  reportKind: 'translation',
  targetName: null,
};

const moderatorSession = {
  userId: 'user-mod',
  username: 'mod',
  email: 'mod@example.com',
  expiresAt: '2027-01-01T00:00:00.000Z',
  role: 'moderator' as const,
};

function isMessage(
  message: unknown,
  type: string,
): message is { type: string; cursor?: string | null; action?: string } {
  return (
    typeof message === 'object' &&
    message !== null &&
    'type' in message &&
    message.type === type
  );
}

describe('Moderation App', () => {
  beforeEach(() => {
    fakeBrowser.reset();
    vi.stubGlobal(
      'fetch',
      vi.fn(() =>
        Promise.resolve({
          ok: false,
          json: () => Promise.resolve(null),
        }),
      ),
    );
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it('shows a remote-only message on mock builds', async () => {
    render(<App source="mock" />);
    expect(await screen.findByText('Moderation is remote only.')).toBeTruthy();
  });

  it('asks a signed-out remote viewer to sign in', async () => {
    const sendMessage = vi.spyOn(browser.runtime, 'sendMessage');
    // The Promise overload is the one the moderation page awaits.
    // eslint-disable-next-line @typescript-eslint/no-misused-promises -- mockImplementation is typed from the callback overload
    sendMessage.mockImplementation(() => Promise.resolve(null));

    render(<App source="remote" />);

    expect(
      await screen.findByText('Sign in from the PixivLingo popup to moderate.'),
    ).toBeTruthy();
  });

  it('blocks a signed-in user who is not a moderator', async () => {
    const sendMessage = vi.spyOn(browser.runtime, 'sendMessage');
    // The Promise overload is the one the moderation page awaits.
    // eslint-disable-next-line @typescript-eslint/no-misused-promises -- mockImplementation is typed from the callback overload
    sendMessage.mockImplementation(() =>
      Promise.resolve({
        userId: 'user-1',
        username: 'reader',
        email: 'reader@example.com',
        expiresAt: '2027-01-01T00:00:00.000Z',
        role: 'user',
      }),
    );

    render(<App source="remote" />);

    expect(await screen.findByText('You cannot view this page.')).toBeTruthy();
  });

  it('lists reports, shows a box diagram, and dismisses a row', async () => {
    const sendMessage = vi.spyOn(browser.runtime, 'sendMessage');
    // The Promise overload is the one the moderation page awaits.
    // eslint-disable-next-line @typescript-eslint/no-misused-promises -- mockImplementation is typed from the callback overload
    sendMessage.mockImplementation((message: unknown) => {
      if (isMessage(message, 'authGetSession')) {
        return Promise.resolve(moderatorSession);
      }
      if (isMessage(message, 'listReports')) {
        return Promise.resolve({
          ok: true,
          value: {
            reports: [translationReport, editReport],
            nextCursor: '2026-12-21T00:00:00.000Z|report-2',
          },
        });
      }
      if (isMessage(message, 'resolveReport')) {
        return Promise.resolve({ ok: true });
      }
      return Promise.resolve({ ok: false, error: 'unavailable' });
    });

    render(<App source="remote" />);

    expect(await screen.findByText('Good evening')).toBeTruthy();
    expect(screen.getByRole('tab', { name: 'Reports' })).toBeTruthy();
    expect(
      screen.getByRole('heading', { name: 'Translation report' }),
    ).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Region edit' })).toBeTruthy();
    expect(screen.getByText('Reason')).toBeTruthy();
    expect(screen.getByText('Wrong translation')).toBeTruthy();
    expect(screen.getByText('Reported translation')).toBeTruthy();
    expect(screen.getByText('Current original')).toBeTruthy();
    expect(screen.getByText('Suggested original')).toBeTruthy();
    expect(screen.getAllByText('こんにちは')).toHaveLength(2);
    expect(screen.getByText('こんばんは')).toBeTruthy();
    expect(screen.getAllByTestId('box-diff-frame')).toHaveLength(2);
    const artworkLinks = screen.getAllByRole('link', { name: 'Artwork 111' });
    expect(artworkLinks).toHaveLength(2);
    expect(artworkLinks[0]).toHaveProperty(
      'href',
      'https://www.pixiv.net/artworks/111',
    );
    expect(screen.getByRole('button', { name: 'Load more' })).toBeTruthy();

    const dismissButtons = screen.getAllByRole('button', { name: 'Dismiss' });
    const firstDismiss = dismissButtons[0];
    if (!firstDismiss) {
      throw new Error('missing Dismiss button');
    }
    fireEvent.click(firstDismiss);
    await vi.waitFor(() => {
      expect(sendMessage).toHaveBeenCalledWith({
        type: 'resolveReport',
        reportId: 'report-1',
        action: 'dismiss',
      });
    });
    await vi.waitFor(() => {
      expect(screen.queryByText('Good evening')).toBeNull();
    });
  });

  it('loads the log tab and a later page', async () => {
    const sendMessage = vi.spyOn(browser.runtime, 'sendMessage');
    // The Promise overload is the one the moderation page awaits.
    // eslint-disable-next-line @typescript-eslint/no-misused-promises -- mockImplementation is typed from the callback overload
    sendMessage.mockImplementation((message: unknown) => {
      if (isMessage(message, 'authGetSession')) {
        return Promise.resolve(moderatorSession);
      }
      if (isMessage(message, 'listReports')) {
        return Promise.resolve({
          ok: true,
          value: { reports: [], nextCursor: null },
        });
      }
      if (isMessage(message, 'listModerationLog')) {
        if (message.cursor) {
          return Promise.resolve({
            ok: true,
            value: {
              entries: [
                {
                  ...logEntry,
                  id: 'action-2',
                  action: 'ban',
                  targetType: 'user',
                  targetId: 'user-9',
                  until: 'permanent',
                  reportKind: null,
                  targetName: 'banned-user',
                },
              ],
              nextCursor: null,
            },
          });
        }
        return Promise.resolve({
          ok: true,
          value: {
            entries: [logEntry],
            nextCursor: '2026-12-22T00:00:00.000Z|action-1',
          },
        });
      }
      return Promise.resolve({ ok: false, error: 'unavailable' });
    });

    render(<App source="remote" />);
    expect(await screen.findByText('No open reports.')).toBeTruthy();

    fireEvent.click(screen.getByRole('tab', { name: 'Log' }));
    expect(await screen.findByText('Dismiss report')).toBeTruthy();
    expect(screen.getByText('Translation report')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Load more' }));
    expect(await screen.findByText('Ban')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'banned-user' })).toHaveProperty(
      'href',
      `${browser.runtime.getURL('')}profile.html?user=user-9`,
    );
  });

  it('shows a row error when a resolution fails', async () => {
    const sendMessage = vi.spyOn(browser.runtime, 'sendMessage');
    // The Promise overload is the one the moderation page awaits.
    // eslint-disable-next-line @typescript-eslint/no-misused-promises -- mockImplementation is typed from the callback overload
    sendMessage.mockImplementation((message: unknown) => {
      if (isMessage(message, 'authGetSession')) {
        return Promise.resolve(moderatorSession);
      }
      if (isMessage(message, 'listReports')) {
        return Promise.resolve({
          ok: true,
          value: { reports: [translationReport], nextCursor: null },
        });
      }
      if (isMessage(message, 'resolveReport')) {
        return Promise.resolve({ ok: false, error: 'report_closed' });
      }
      return Promise.resolve({ ok: false, error: 'unavailable' });
    });

    render(<App source="remote" />);
    expect(await screen.findByText('Good evening')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Mark as resolved' }));
    expect(
      await screen.findByText('This report is already closed.'),
    ).toBeTruthy();
  });
});
