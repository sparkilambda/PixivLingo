import { useEffect, useState } from 'react';
import { moderationErrorMessage } from '../../content/messages';
import { PROVIDER_SOURCE, type ProviderSource } from '../../lib/build-flags';
import { languageLabel } from '../../lib/languages';
import {
  requestAuthSession,
  requestProfile,
  sendRestrictUser,
} from '../../lib/messages';
import type { PublicSession } from '../../lib/storage';
import type {
  ProfileActivity,
  RestrictionKind,
  UserProfile,
} from '../../lib/types';
import { DisplayNameForm } from './DisplayNameForm';

type PageState =
  | { kind: 'loading' }
  | { kind: 'signed-out' }
  | { kind: 'missing-user' }
  | { kind: 'forbidden' }
  | { kind: 'not-found' }
  | { kind: 'unavailable' }
  | { kind: 'ready'; profile: UserProfile; session: PublicSession | null };

function userIdFromSearch(search: string): string | null {
  const value = new URLSearchParams(search).get('user');
  if (!value) {
    return null;
  }
  return value;
}

function restrictionLabel(until: string): string {
  if (until === 'permanent') {
    return 'Banned';
  }
  const date = new Date(until);
  if (Number.isNaN(date.getTime())) {
    return `Timed out until ${until}`;
  }
  return `Timed out until ${date.toLocaleString()}`;
}

function snippet(text: string): string {
  const compact = text.replace(/\s+/g, ' ').trim();
  if (compact.length <= 80) {
    return compact;
  }
  return `${compact.slice(0, 77)}...`;
}

function formatWhen(value: string | null): string | null {
  if (!value) {
    return null;
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }
  return date.toLocaleString();
}

async function loadProfile(source: ProviderSource): Promise<PageState> {
  const userId = userIdFromSearch(window.location.search);
  if (!userId) {
    return { kind: 'missing-user' };
  }

  const session = source === 'mock' ? null : await requestAuthSession();
  if (source === 'remote' && !session) {
    return { kind: 'signed-out' };
  }

  const result = await requestProfile(userId);
  if (!result.ok) {
    if (result.error === 'unauthorized') {
      return { kind: 'signed-out' };
    }
    if (result.error === 'forbidden') {
      return { kind: 'forbidden' };
    }
    if (result.error === 'not_found') {
      return { kind: 'not-found' };
    }
    return { kind: 'unavailable' };
  }

  return { kind: 'ready', profile: result.value, session };
}

function isOwnProfile(
  source: ProviderSource,
  session: PublicSession | null,
  profile: UserProfile,
): boolean {
  if (source === 'mock') {
    return profile.id === 'you';
  }
  return session?.userId === profile.id;
}

function canModerateProfile(
  source: ProviderSource,
  session: PublicSession | null,
  profile: UserProfile,
): boolean {
  return (
    source === 'remote' &&
    session?.role === 'moderator' &&
    session.userId !== profile.id &&
    profile.role !== 'moderator'
  );
}

function ActivityItem({ item }: { item: ProfileActivity }) {
  const when = formatWhen(item.createdAt);
  return (
    <li>
      <div className="profile-activity-head">
        <span>{item.kind === 'region' ? 'Region' : 'Translation'}</span>
        {item.language ? (
          <span className="pl-chip">{languageLabel(item.language)}</span>
        ) : null}
        {when ? <span className="profile-meta">{when}</span> : null}
      </div>
      <p className="profile-activity-text">{snippet(item.text)}</p>
      <a href={`https://www.pixiv.net/artworks/${item.illustId}`}>
        Artwork {item.illustId}
      </a>
    </li>
  );
}

export default function App({
  source = PROVIDER_SOURCE,
}: {
  source?: ProviderSource;
}) {
  const [state, setState] = useState<PageState>({ kind: 'loading' });
  const [actionError, setActionError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void loadProfile(source).then((next) => {
      if (!cancelled) {
        setState(next);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [source]);

  const applyRestriction = async (kind: RestrictionKind | null) => {
    if (state.kind !== 'ready') {
      return;
    }
    setBusy(true);
    setActionError(null);
    const response = await sendRestrictUser(state.profile.id, kind);
    setBusy(false);
    if (!response.ok) {
      setActionError(moderationErrorMessage(response.error));
      return;
    }
    setState(await loadProfile(source));
  };

  if (state.kind === 'loading') {
    return (
      <main className="profile-page">
        <h1>Profile</h1>
        <p>Loading…</p>
      </main>
    );
  }

  if (state.kind === 'signed-out') {
    return (
      <main className="profile-page">
        <h1>Profile</h1>
        <p>Sign in from the PixivLingo popup to view this profile.</p>
      </main>
    );
  }

  if (state.kind === 'missing-user') {
    return (
      <main className="profile-page">
        <h1>Profile</h1>
        <p>This profile link is missing a user.</p>
      </main>
    );
  }

  if (state.kind === 'forbidden') {
    return (
      <main className="profile-page">
        <h1>Profile</h1>
        <p>You cannot view this profile.</p>
      </main>
    );
  }

  if (state.kind === 'not-found') {
    return (
      <main className="profile-page">
        <h1>Profile</h1>
        <p>This profile was not found.</p>
      </main>
    );
  }

  if (state.kind === 'unavailable') {
    return (
      <main className="profile-page">
        <h1>Profile</h1>
        <p>Could not load this profile. Try again.</p>
      </main>
    );
  }

  const { profile, session } = state;
  const joined =
    profile.joinedAt === null
      ? 'Local mock account'
      : `Joined ${formatWhen(profile.joinedAt) ?? profile.joinedAt}`;
  const showModeration = canModerateProfile(source, session, profile);
  const showDisplayNameForm = isOwnProfile(source, session, profile);
  const heading = profile.displayName ?? profile.username;

  return (
    <main className="profile-page">
      <h1>{heading}</h1>
      <p className="profile-meta">@{profile.username}</p>
      <p className="profile-meta">{joined}</p>
      {showDisplayNameForm ? (
        <DisplayNameForm
          displayName={profile.displayName}
          onSaved={async () => {
            setState(await loadProfile(source));
          }}
        />
      ) : null}
      <div className="profile-counts">
        <p>
          {profile.counts.regions}{' '}
          {profile.counts.regions === 1 ? 'region' : 'regions'}
        </p>
        <p>
          {profile.counts.translations}{' '}
          {profile.counts.translations === 1 ? 'translation' : 'translations'}
        </p>
      </div>
      {profile.restriction ? (
        <p className="profile-restriction">
          {restrictionLabel(profile.restriction.until)}
        </p>
      ) : null}
      {showModeration ? (
        <div>
          <div className="profile-actions">
            {profile.restriction ? (
              <button
                type="button"
                className="pl-button"
                disabled={busy}
                onClick={() => {
                  void applyRestriction(null);
                }}
              >
                Lift
              </button>
            ) : (
              <>
                <button
                  type="button"
                  className="pl-button"
                  disabled={busy}
                  onClick={() => {
                    void applyRestriction('timeout_1d');
                  }}
                >
                  Time out 1 day
                </button>
                <button
                  type="button"
                  className="pl-button"
                  disabled={busy}
                  onClick={() => {
                    void applyRestriction('timeout_7d');
                  }}
                >
                  Time out 7 days
                </button>
                <button
                  type="button"
                  className="pl-button pl-button-danger"
                  disabled={busy}
                  onClick={() => {
                    void applyRestriction('ban');
                  }}
                >
                  Ban
                </button>
              </>
            )}
          </div>
          {actionError ? (
            <p className="profile-error" aria-live="polite">
              {actionError}
            </p>
          ) : null}
        </div>
      ) : null}
      <h2>Recent activity</h2>
      {profile.activity.length === 0 ? (
        <p className="profile-meta">No recent activity.</p>
      ) : (
        <ul className="profile-activity">
          {profile.activity.map((item) => (
            <ActivityItem key={`${item.kind}-${item.id}`} item={item} />
          ))}
        </ul>
      )}
    </main>
  );
}
