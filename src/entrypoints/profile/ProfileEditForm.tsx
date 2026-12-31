import { useState } from 'react';
import { BIO_MAX, parseBio } from '../../lib/bio';
import { parseDisplayNameInput } from '../../lib/display-name';
import { sendSetDisplayName, sendUpdateProfile } from '../../lib/messages';
import {
  isNormalizedProfileLink,
  normalizeProfileLink,
  PROFILE_LINK_MAX,
} from '../../lib/profile-links';
import type {
  DisplayNameErrorCode,
  ProfileLink,
  ProfileUpdateErrorCode,
  ProfileVisibility,
  UserProfile,
} from '../../lib/types';
import { ProfileLinkList } from './ProfileLinkList';

export function displayNameErrorMessage(code: DisplayNameErrorCode): string {
  if (code === 'taken') {
    return 'That display name is taken.';
  }
  if (code === 'invalid') {
    return 'That display name is invalid.';
  }
  if (code === 'rate_limited') {
    return 'Too many changes, try later.';
  }
  if (code === 'restricted') {
    return 'You cannot change your display name while restricted.';
  }
  if (code === 'unauthorized') {
    return 'Sign in from the Popyomi popup to change your display name.';
  }
  if (code === 'forbidden') {
    return 'You cannot change this display name.';
  }
  return 'Could not save the display name. Try again.';
}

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
    return 'Sign in from the Popyomi popup to edit this profile.';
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
  onCancel,
}: {
  profile: UserProfile;
  onSaved: () => Promise<void> | void;
  onCancel: () => void;
}) {
  const [displayName, setDisplayName] = useState(profile.displayName ?? '');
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

  const addLink = (value = draftLink) => {
    setLinkError(null);
    if (links.length >= PROFILE_LINK_MAX) {
      setLinkError('A profile can have at most 20 links.');
      return false;
    }
    const parsed = normalizeProfileLink(value);
    if (!isNormalizedProfileLink(parsed)) {
      setLinkError(linkErrorMessage(parsed.error));
      return false;
    }
    if (links.some((link) => link.url === parsed.url)) {
      setLinkError('That link is already on the profile.');
      return false;
    }
    setLinks([...links, { url: parsed.url, platform: parsed.platform }]);
    setDraftLink('');
    return true;
  };

  const save = async () => {
    setBusy(true);
    setError(null);
    const parsedName = parseDisplayNameInput(displayName);
    if (!parsedName.ok) {
      setBusy(false);
      setError(displayNameErrorMessage('invalid'));
      return;
    }
    const parsedBio = parseBio(bio);
    if (!parsedBio.ok) {
      setBusy(false);
      setError(profileUpdateErrorMessage('invalid_bio'));
      return;
    }
    let nextLinks = links;
    if (draftLink.trim().length > 0) {
      if (nextLinks.length >= PROFILE_LINK_MAX) {
        setBusy(false);
        setLinkError('A profile can have at most 20 links.');
        return;
      }
      const parsed = normalizeProfileLink(draftLink);
      if (!isNormalizedProfileLink(parsed)) {
        setBusy(false);
        setLinkError(linkErrorMessage(parsed.error));
        return;
      }
      if (nextLinks.some((link) => link.url === parsed.url)) {
        setBusy(false);
        setLinkError('That link is already on the profile.');
        return;
      }
      nextLinks = [
        ...nextLinks,
        { url: parsed.url, platform: parsed.platform },
      ];
      setLinks(nextLinks);
      setDraftLink('');
    }
    if (parsedName.name !== profile.displayName) {
      const nameResponse = await sendSetDisplayName(parsedName.name);
      if (!nameResponse.ok) {
        setBusy(false);
        setError(displayNameErrorMessage(nameResponse.error));
        return;
      }
      setDisplayName(nameResponse.value.displayName ?? '');
    }
    const response = await sendUpdateProfile({
      bio: parsedBio.bio,
      links: nextLinks.map((link) => link.url),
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
        Display name
        <input
          className="popyomi-input"
          type="text"
          value={displayName}
          autoComplete="nickname"
          onChange={(event) => {
            setDisplayName(event.target.value);
          }}
        />
      </label>
      <label className="profile-edit-label">
        Bio
        <textarea
          className="popyomi-input"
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
            className="popyomi-input"
            type="text"
            value={draftLink}
            onChange={(event) => {
              setDraftLink(event.target.value);
            }}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault();
                addLink();
              }
            }}
          />
        </label>
        <button
          type="button"
          className="popyomi-button"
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
        <ProfileLinkList links={links} onChange={setLinks} />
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
          className="popyomi-button popyomi-button-primary"
          disabled={busy}
        >
          Save profile
        </button>
        <button
          type="button"
          className="popyomi-button"
          disabled={busy}
          onClick={onCancel}
        >
          Cancel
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
