# PixivLingo privacy policy

Last updated: 2026-12-29

PixivLingo is a browser extension that shows translations on Pixiv artwork pages and uses those translations for Japanese study. This policy describes what the extension stores on the device and what it sends to the PixivLingo API.

Tester builds and the later public build talk to the production Worker. The Worker runs on Cloudflare and stores data in Cloudflare D1.

## What stays on the device

The extension stores these values in browser extension storage:

- Mode: Translation, Study, or Disabled.
- The ordered list of preferred languages.
- The signed-in session: session token, user id, username, email, expiry, and role.
- A short-lived account form draft: which form was open, the username, and the email. The password is not stored.
- The time of the last session check.
- In mock builds only: local votes, mock submissions, a mock display name, a mock profile (bio, links, and privacy settings), mock reports, mock translation requests, and mock post metadata.

Mock builds are for local review and automated tests. Store and tester packages are remote builds and do not include mock fixtures.

## What the extension sends

The content script reads the current Pixiv artwork page so it can place overlays. It does not send Pixiv cookies, Pixiv login state, or image bytes.

When a moderator opens the Reports tab, the extension asks Pixiv for that artwork's page list and loads the matching master image so the region boxes can be drawn on the page. Those requests omit cookies. The image is shown in the extension and is not stored.

When the Browse page shows a thumbnail, the extension asks Pixiv for that artwork's page list and loads a thumbnail image. Those requests omit cookies. R-18 artworks make no thumbnail request. The image is shown in the extension and is not stored.

When the mode is Translation or Study, the background worker calls the PixivLingo API with:

- The artwork id, so the Worker can return regions and translations for that post.
- The artwork ids of thumbnails visible on a Pixiv listing page, so the Worker can say which of those artworks have translations and in which languages.
- Region boxes and the original Japanese text, when a signed-in user adds a region.
- Translation text and language, when a signed-in user adds a translation.
- Vote values, when a signed-in user rates a translation.
- Username, email, and password, when the user creates an account or signs in.
- The session token, on later authenticated requests.
- A display name, when the signed-in user sets one.
- A bio, profile links, and privacy settings, when the signed-in user edits their profile.
- A user id, when anyone opens a profile. Signed-out visitors can open a public profile.
- A user id, when a signed-in user follows or unfollows that user.
- `following=1`, when a signed-in user filters Browse to people they follow.
- A report reason, optional note, and, for a suggested region edit, the suggested original text or box, when a signed-in user reports a translation or suggests an edit.
- The artwork id and the requested language, when a signed-in user asks for an artwork to be translated.
- The artwork title, artist name, artist id, and R-18 status read from the artwork page, when a signed-in user adds a region or requests a translation.

Signed-out users can read regions and translations. Writes need a signed-in account.

## What the Worker stores

Cloudflare D1 stores:

- Username, unverified email address, role, join date, optional display name, optional bio, profile links, profile visibility, and whether activity is hidden.
- A PBKDF2-SHA256 password hash with a per-user salt. The password itself is not stored.
- Session rows. The session token is stored as a SHA-256 hash.
- Failed sign-in counts and lockout times for a username.
- Regions: artwork id, page index, normalized box, original Japanese text, author, moderation flags, and soft-delete fields.
- Translation candidates: language, text, author, moderation flags, and soft-delete fields.
- Votes and vote-write timestamps.
- Display-name change timestamps.
- Profile-change timestamps, used for the hourly bio and link limit.
- Moderation actions: who timed out, banned, lifted, deleted, edited, or resolved a report, and when.
- Reports: the reporter, the target region or translation, the reason, the optional note, any suggested text or box, the status, and who resolved it.
- Translation requests: the user, the artwork id, and the requested language.
- Request-write timestamps, used for the hourly limit.
- Post metadata: the artwork id, title, artist name, artist id, and R-18 status saved from the artwork page.
- Follow relationships: the follower, the followee, and the time of the follow.
- Achievement unlocks: the user, the achievement, the level, the unlock time, and the source contribution id.

The Worker does not store Pixiv images. Cloudflare may keep ordinary request logs for the Worker, including IP address and time, as part of running the service.

## What PixivLingo does not do

- No analytics, advertising, or tracking pixels.
- No sale of personal data.
- No reading or sending of Pixiv cookies.
- No download or re-hosting of Pixiv images.
- No email is sent. The email address is stored and is not verified.

## Who can see the data

- Regions, translations, vote counts, translation-request counts, Browse lists, saved post metadata, and public display names (or the username when no display name is set) are returned to anyone using the extension.
- A private profile is visible only to that user and to moderators. A public profile is visible to anyone using the extension, including signed-out visitors. If the owner hides activity, a public viewer does not see recent activity or translated works. The profile response does not include the email address.
- Follower and following counts, profile tags, and achievements are visible whenever the profile is visible, including a public profile with activity hidden. Achievement history shows unlock dates to every viewer who can see the profile. Artwork links in that history are shown only to the owner, a moderator, or a public viewer when activity is shown. The Worker does not publish a follower or following list.
- A signed-in user can follow only a profile they can see. The Browse "From people I follow" filter includes translations by followed users whose profile is public with activity shown. Moderators see translations from everyone they follow.
- Moderators can see every profile in full, including deleted contributions and restriction history. They can see restriction state, remove regions or translations, clear a user's bio and links, and review reports and the moderation log.

## Retention and deletion

- Soft-deleted regions and translations stay in D1 with `deleted_at` set. Reads ignore them.
- Expired sessions and stale sign-in failure rows are deleted by an hourly Worker job.
- An operator can reset a forgotten password. There is no self-service account deletion in this version.
- Uninstalling the extension removes the local extension storage for that browser profile. It does not delete the Worker account or submissions.

## Contact

Questions about this policy can go to the repository issues at [https://github.com/sparkilambda/PixivLingo](https://github.com/sparkilambda/PixivLingo).
