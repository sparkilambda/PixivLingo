# PixivLingo privacy policy

Last updated: 2026-12-22

PixivLingo is a browser extension that shows translations on Pixiv artwork pages and uses those translations for Japanese study. This policy describes what the extension stores on the device and what it sends to the PixivLingo API.

Tester builds talk to the staging Worker. A later public build will talk to the production Worker. Both Workers run on Cloudflare and store data in Cloudflare D1.

## What stays on the device

The extension stores these values in browser extension storage:

- Mode: Translation, Study, or Disabled.
- The ordered list of preferred languages.
- The signed-in session: session token, user id, username, email, expiry, and role.
- A short-lived account form draft: which form was open, the username, and the email. The password is not stored.
- The time of the last session check.
- In mock builds only: local votes, mock submissions, and a mock display name.

Mock builds are for local review and automated tests. Store and tester packages are remote builds and do not include mock fixtures.

## What the extension sends

The content script reads the current Pixiv artwork page so it can place overlays. It does not send Pixiv cookies, Pixiv login state, or image bytes.

When the mode is Translation or Study, the background worker calls the PixivLingo API with:

- The artwork id, so the Worker can return regions and translations for that post.
- Region boxes and the original Japanese text, when a signed-in user adds a region.
- Translation text and language, when a signed-in user adds a translation.
- Vote values, when a signed-in user rates a translation.
- Username, email, and password, when the user creates an account or signs in.
- The session token, on later authenticated requests.
- A display name, when the signed-in user sets one.
- A user id, when that user or a moderator opens a profile.

Signed-out users can read regions and translations. Writes need a signed-in account.

## What the Worker stores

Cloudflare D1 stores:

- Username, unverified email address, role, join date, and optional display name.
- A PBKDF2-SHA256 password hash with a per-user salt. The password itself is not stored.
- Session rows. The session token is stored as a SHA-256 hash.
- Failed sign-in counts and lockout times for a username.
- Regions: artwork id, page index, normalized box, original Japanese text, author, moderation flags, and soft-delete fields.
- Translation candidates: language, text, author, moderation flags, and soft-delete fields.
- Votes and vote-write timestamps.
- Display-name change timestamps.
- Moderation actions: who timed out, banned, lifted, or deleted what, and when.

The Worker does not store Pixiv images. Cloudflare may keep ordinary request logs for the Worker, including IP address and time, as part of running the service.

## What PixivLingo does not do

- No analytics, advertising, or tracking pixels.
- No sale of personal data.
- No reading or sending of Pixiv cookies.
- No download or re-hosting of Pixiv images.
- No email is sent. The email address is stored and is not verified.

## Who can see the data

- Regions, translations, vote counts, and public display names (or the username when no display name is set) are returned to anyone using the extension on that artwork.
- A profile page is visible only to that user and to moderators. The profile response does not include the email address.
- Moderators can see restriction state and can remove regions or translations.

## Retention and deletion

- Soft-deleted regions and translations stay in D1 with `deleted_at` set. Reads ignore them.
- Expired sessions and stale sign-in failure rows are deleted by an hourly Worker job.
- An operator can reset a forgotten password. There is no self-service account deletion in this version.
- Uninstalling the extension removes the local extension storage for that browser profile. It does not delete the Worker account or submissions.

## Contact

Questions about this policy can go to the repository issues at [https://github.com/sparkilambda/PixivLingo](https://github.com/sparkilambda/PixivLingo).
