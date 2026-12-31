import { useEffect, useState } from 'react';
import { moderationErrorMessage } from '../../content/messages';
import { tagLabel } from '../../lib/tags';
import { PROVIDER_SOURCE, type ProviderSource } from '../../lib/build-flags';
import { languageLabel } from '../../lib/languages';
import {
  requestAuthSession,
  requestProfile,
  requestProfileWorks,
  sendRestrictUser,
  sendSetFollow,
} from '../../lib/messages';
import { profileLinkLabel } from '../../lib/profile-links';
import type { PublicSession } from '../../lib/storage';
import type {
  BrowseTranslatedEntry,
  FollowErrorCode,
  ProfileActivity,
  RestrictionKind,
  UserProfile,
} from '../../lib/types';
import { PostCard } from '../browse/PostCard';
import { AchievementBadge } from './AchievementBadge';
import { ModeratorSections } from './ModeratorSections';
import { ProfileEditForm } from './ProfileEditForm';

type PageState =
  | { kind: 'loading' }
  | { kind: 'missing-user' }
  | { kind: 'private' }
  | { kind: 'forbidden' }
  | { kind: 'not-found' }
  | { kind: 'unavailable' }
  | { kind: 'ready'; profile: UserProfile; session: PublicSession | null };

type WorksState =
  | { kind: 'idle' }
  | { kind: 'unavailable' }
  | {
      kind: 'ready';
      entries: BrowseTranslatedEntry[];
      nextCursor: string | null;
    };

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

export function followErrorMessage(
  code: FollowErrorCode,
  until?: string,
): string {
  if (code === 'unauthorized') {
    return 'Sign in from the Popyomi popup to follow.';
  }
  if (code === 'private') {
    return 'This profile is private.';
  }
  if (code === 'restricted') {
    if (until === 'permanent') {
      return 'Your account can no longer follow.';
    }
    if (until) {
      const date = new Date(until);
      const when = Number.isNaN(date.getTime()) ? until : date.toLocaleString();
      return `You can follow again after ${when}.`;
    }
    return 'You cannot follow while restricted.';
  }
  if (code === 'too_many_follows') {
    return 'You can follow at most 1,000 people.';
  }
  if (code === 'not_found') {
    return 'This profile was not found.';
  }
  if (code === 'invalid') {
    return 'You cannot follow this profile.';
  }
  if (code === 'forbidden' || code === 'unsupported') {
    return 'You cannot do that.';
  }
  return 'Could not update follow. Try again.';
}

async function loadProfile(source: ProviderSource): Promise<PageState> {
  const userId = userIdFromSearch(window.location.search);
  if (!userId) {
    return { kind: 'missing-user' };
  }

  const session = source === 'mock' ? null : await requestAuthSession();
  const result = await requestProfile(userId);
  if (!result.ok) {
    if (result.error === 'private') {
      return { kind: 'private' };
    }
    if (result.error === 'forbidden' || result.error === 'unauthorized') {
      return { kind: 'forbidden' };
    }
    if (result.error === 'not_found') {
      return { kind: 'not-found' };
    }
    return { kind: 'unavailable' };
  }

  return { kind: 'ready', profile: result.value, session };
}

async function loadWorks(page: PageState): Promise<WorksState> {
  if (page.kind !== 'ready' || page.profile.activityHidden) {
    return { kind: 'idle' };
  }
  const result = await requestProfileWorks(page.profile.id);
  if (!result.ok) {
    return { kind: 'unavailable' };
  }
  return {
    kind: 'ready',
    entries: result.value.entries,
    nextCursor: result.value.nextCursor,
  };
}

async function loadPage(
  source: ProviderSource,
): Promise<{ page: PageState; works: WorksState }> {
  const page = await loadProfile(source);
  return { page, works: await loadWorks(page) };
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

function canFollowProfile(
  source: ProviderSource,
  session: PublicSession | null,
  profile: UserProfile,
): boolean {
  return (
    source === 'remote' &&
    session !== null &&
    session.userId !== profile.id &&
    profile.viewerFollows !== null
  );
}

function ActivityItem({ item }: { item: ProfileActivity }) {
  const when = formatWhen(item.createdAt);
  return (
    <li>
      <div className="profile-activity-head">
        <span>{item.kind === 'region' ? 'Region' : 'Translation'}</span>
        {item.language ? (
          <span className="popyomi-chip">{languageLabel(item.language)}</span>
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
  const [works, setWorks] = useState<WorksState>({ kind: 'idle' });
  const [actionError, setActionError] = useState<string | null>(null);
  const [followError, setFollowError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(false);

  const reload = async () => {
    const next = await loadPage(source);
    setState(next.page);
    setWorks(next.works);
    return next.page;
  };

  useEffect(() => {
    let cancelled = false;
    void loadPage(source).then((next) => {
      if (!cancelled) {
        setState(next.page);
        setWorks(next.works);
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
    await reload();
  };

  const applyFollow = async () => {
    if (state.kind !== 'ready' || state.profile.viewerFollows === null) {
      return;
    }
    setBusy(true);
    setFollowError(null);
    const response = await sendSetFollow(
      state.profile.id,
      !state.profile.viewerFollows,
    );
    setBusy(false);
    if (!response.ok) {
      setFollowError(followErrorMessage(response.error, response.until));
      return;
    }
    await reload();
  };

  const loadMoreWorks = async () => {
    if (state.kind !== 'ready' || works.kind !== 'ready' || !works.nextCursor) {
      return;
    }
    const result = await requestProfileWorks(
      state.profile.id,
      works.nextCursor,
    );
    if (!result.ok) {
      return;
    }
    setWorks({
      kind: 'ready',
      entries: [...works.entries, ...result.value.entries],
      nextCursor: result.value.nextCursor,
    });
  };

  if (state.kind === 'loading') {
    return (
      <main className="profile-page">
        <h1>Profile</h1>
        <p>Loading…</p>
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

  if (state.kind === 'private') {
    return (
      <main className="profile-page">
        <h1>Profile</h1>
        <p>This profile is private.</p>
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
  const showFollow = canFollowProfile(source, session, profile);
  const ownProfile = isOwnProfile(source, session, profile);
  const heading = profile.displayName ?? profile.username;

  return (
    <main className="profile-page">
      <div className="profile-header">
        <h1>{heading}</h1>
        {ownProfile && !editing ? (
          <button
            type="button"
            className="popyomi-button"
            onClick={() => {
              setEditing(true);
            }}
          >
            Edit profile
          </button>
        ) : null}
        {showFollow ? (
          <button
            type="button"
            className="popyomi-button"
            disabled={busy}
            onClick={() => {
              void applyFollow();
            }}
          >
            {profile.viewerFollows ? 'Following' : 'Follow'}
          </button>
        ) : null}
      </div>
      {followError ? (
        <p className="profile-error" aria-live="polite">
          {followError}
        </p>
      ) : null}
      <p className="profile-meta">@{profile.username}</p>
      {profile.tags.length === 0 ? null : (
        <ul className="profile-tags">
          {profile.tags.map((tag) => (
            <li key={tag} className="popyomi-chip">
              {tagLabel(tag)}
            </li>
          ))}
        </ul>
      )}
      <p className="profile-meta">{joined}</p>
      {profile.achievements.length === 0 ? null : (
        <ul className="profile-achievements">
          {profile.achievements.map((achievement) => (
            <li key={achievement.id}>
              <AchievementBadge achievement={achievement} />
            </li>
          ))}
        </ul>
      )}
      {ownProfile && editing ? (
        <ProfileEditForm
          profile={profile}
          onSaved={async () => {
            await reload();
            setEditing(false);
          }}
          onCancel={() => {
            setEditing(false);
          }}
        />
      ) : null}
      {editing ? null : profile.bio ? (
        <p className="profile-bio">{profile.bio}</p>
      ) : null}
      {editing || profile.links.length === 0 ? null : (
        <ul className="profile-links">
          {profile.links.map((link) => (
            <li key={link.url}>
              <a
                href={link.url}
                target="_blank"
                rel="noopener noreferrer nofollow ugc"
              >
                {profileLinkLabel(link)}
              </a>
            </li>
          ))}
        </ul>
      )}
      <div className="profile-counts">
        <p>
          {profile.counts.regions}{' '}
          {profile.counts.regions === 1 ? 'region' : 'regions'}
        </p>
        <p>
          {profile.counts.translations}{' '}
          {profile.counts.translations === 1 ? 'translation' : 'translations'}
        </p>
        <p>
          {profile.counts.followers}{' '}
          {profile.counts.followers === 1 ? 'follower' : 'followers'}
        </p>
        <p>{profile.counts.following} following</p>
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
                className="popyomi-button"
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
                  className="popyomi-button"
                  disabled={busy}
                  onClick={() => {
                    void applyRestriction('timeout_1d');
                  }}
                >
                  Time out 1 day
                </button>
                <button
                  type="button"
                  className="popyomi-button"
                  disabled={busy}
                  onClick={() => {
                    void applyRestriction('timeout_7d');
                  }}
                >
                  Time out 7 days
                </button>
                <button
                  type="button"
                  className="popyomi-button popyomi-button-danger"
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
      {profile.moderation ? (
        <ModeratorSections
          userId={profile.id}
          moderation={profile.moderation}
          canClear={showModeration}
          onCleared={async () => {
            await reload();
          }}
        />
      ) : null}
      {profile.activityHidden ? (
        <p className="profile-meta">
          Activity and translated works are hidden.
        </p>
      ) : (
        <>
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
          <h2>Translated works</h2>
          {works.kind === 'idle' ? <p>Loading…</p> : null}
          {works.kind === 'unavailable' ? (
            <p>Could not load translated works. Try again.</p>
          ) : null}
          {works.kind === 'ready' && works.entries.length === 0 ? (
            <p className="profile-meta">No translated works.</p>
          ) : null}
          {works.kind === 'ready' && works.entries.length > 0 ? (
            <ul className="browse-list">
              {works.entries.map((entry) => (
                <PostCard
                  key={entry.illustId}
                  illustId={entry.illustId}
                  post={entry.post}
                >
                  <p className="browse-meta">{entry.languages.join(', ')}</p>
                </PostCard>
              ))}
            </ul>
          ) : null}
          {works.kind === 'ready' && works.nextCursor ? (
            <button
              type="button"
              className="popyomi-button"
              onClick={() => {
                void loadMoreWorks();
              }}
            >
              Load more
            </button>
          ) : null}
        </>
      )}
    </main>
  );
}
