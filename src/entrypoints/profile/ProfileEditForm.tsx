import { useState } from 'react';
import { BIO_MAX, parseBio } from '../../lib/bio';
import { sendUpdateProfile } from '../../lib/messages';
import {
  isNormalizedProfileLink,
  normalizeProfileLink,
  PROFILE_LINK_MAX,
  profileLinkLabel,
} from '../../lib/profile-links';
import type {
  ProfileLink,
  ProfileUpdateErrorCode,
  ProfileVisibility,
  UserProfile,
} from '../../lib/types';

export function profileUpdateErrorMessage(
  code: ProfileUpdateErrorCode,
): string {
  if (code === 'invalid_bio') {
    return 'That bio is invalid. Use plain text, up to 300 characters and 5 lines, with no links.';
  }
  if (code === 'invalid_link') {
    return 'That link is not allowed.';
  }
  if (code === 'duplicate_link') {
    return 'That link is already on the profile.';
  }
  if (code === 'too_many_links') {
    return 'A profile can have at most 20 links.';
  }
  if (code === 'rate_limited') {
    return 'Too many changes, try later.';
  }
  if (code === 'restricted') {
    return 'You cannot change your bio or links while restricted.';
  }
  if (code === 'unauthorized') {
    return 'Sign in from the PixivLingo popup to edit this profile.';
  }
  if (code === 'forbidden') {
    return 'You cannot edit this profile.';
  }
  return 'Could not save the profile. Try again.';
}

function linkErrorMessage(code: string): string {
  if (code === 'duplicate_link') {
    return 'That link is already on the profile.';
  }
  return 'That link is not allowed.';
}

export function ProfileEditForm({
  profile,
  onSaved,
}: {
  profile: UserProfile;
  onSaved: () => Promise<void> | void;
}) {
  const [bio, setBio] = useState(profile.bio ?? '');
  const [links, setLinks] = useState<ProfileLink[]>(profile.links);
  const [draftLink, setDraftLink] = useState('');
  const [visibility, setVisibility] = useState<ProfileVisibility>(
    profile.visibility,
  );
  const [hideActivity, setHideActivity] = useState(profile.hideActivity);
  const [linkError, setLinkError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const addLink = () => {
    setLinkError(null);
    if (links.length >= PROFILE_LINK_MAX) {
      setLinkError('A profile can have at most 20 links.');
      return;
    }
    const parsed = normalizeProfileLink(draftLink);
    if (!isNormalizedProfileLink(parsed)) {
      setLinkError(linkErrorMessage(parsed.error));
      return;
    }
    if (links.some((link) => link.url === parsed.url)) {
      setLinkError('That link is already on the profile.');
      return;
    }
    setLinks([...links, { url: parsed.url, platform: parsed.platform }]);
    setDraftLink('');
  };

  const moveLink = (index: number, direction: -1 | 1) => {
    const next = index + direction;
    if (next < 0 || next >= links.length) {
      return;
    }
    const copy = [...links];
    const current = copy[index];
    const swap = copy[next];
    if (!current || !swap) {
      return;
    }
    copy[index] = swap;
    copy[next] = current;
    setLinks(copy);
  };

  const save = async () => {
    setBusy(true);
    setError(null);
    const parsedBio = parseBio(bio);
    if (!parsedBio.ok) {
      setBusy(false);
      setError(profileUpdateErrorMessage('invalid_bio'));
      return;
    }
    const response = await sendUpdateProfile({
      bio: parsedBio.bio,
      links: links.map((link) => link.url),
      visibility,
      hideActivity,
    });
    setBusy(false);
    if (!response.ok) {
      setError(profileUpdateErrorMessage(response.error));
      return;
    }
    setBio(response.value.bio ?? '');
    setLinks(response.value.links);
    setVisibility(response.value.visibility);
    setHideActivity(response.value.hideActivity);
    await onSaved();
  };

  return (
    <form
      className="profile-edit"
      onSubmit={(event) => {
        event.preventDefault();
        void save();
      }}
    >
      <h2>Edit profile</h2>
      <label className="profile-edit-label">
        Bio
        <textarea
          className="pl-input"
          value={bio}
          rows={4}
          maxLength={BIO_MAX}
          onChange={(event) => {
            setBio(event.target.value);
          }}
        />
      </label>
      <p className="profile-meta">
        {bio.trim().length} / {BIO_MAX}
      </p>
      <div className="profile-links-editor">
        <label className="profile-edit-label">
          Add a link
          <input
            className="pl-input"
            type="text"
            value={draftLink}
            onChange={(event) => {
              setDraftLink(event.target.value);
            }}
          />
        </label>
        <button
          type="button"
          className="pl-button"
          onClick={() => {
            addLink();
          }}
        >
          Add
        </button>
        <p className="profile-meta">
          {links.length} / {PROFILE_LINK_MAX}
        </p>
        {linkError ? (
          <p className="profile-error" aria-live="polite">
            {linkError}
          </p>
        ) : null}
        <ul className="profile-link-list">
          {links.map((link, index) => (
            <li key={link.url}>
              <span>
                {profileLinkLabel(link)} {link.url}
              </span>
              <div className="profile-actions">
                <button
                  type="button"
                  className="pl-button"
                  disabled={index === 0}
                  onClick={() => {
                    moveLink(index, -1);
                  }}
                >
                  Move up
                </button>
                <button
                  type="button"
                  className="pl-button"
                  disabled={index === links.length - 1}
                  onClick={() => {
                    moveLink(index, 1);
                  }}
                >
                  Move down
                </button>
                <button
                  type="button"
                  className="pl-button"
                  onClick={() => {
                    setLinks(links.filter((_, item) => item !== index));
                  }}
                >
                  Remove
                </button>
              </div>
            </li>
          ))}
        </ul>
      </div>
      <label className="profile-toggle">
        <input
          type="checkbox"
          checked={visibility === 'public'}
          onChange={(event) => {
            setVisibility(event.target.checked ? 'public' : 'private');
          }}
        />
        Public profile
      </label>
      <label className="profile-toggle">
        <input
          type="checkbox"
          checked={hideActivity}
          onChange={(event) => {
            setHideActivity(event.target.checked);
          }}
        />
        Hide my activity and translated works
      </label>
      <div className="profile-actions">
        <button
          type="submit"
          className="pl-button pl-button-primary"
          disabled={busy}
        >
          Save profile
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
