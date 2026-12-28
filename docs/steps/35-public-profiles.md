# Step 35: Public profiles and privacy

- Branch: `step/35-public-profiles`
- Status: Ready for review

## What changed

- Profiles default to private. The owner can make a profile public, or hide recent activity and translated works. The owner and moderators always see the full profile. Anyone else, including a signed-out visitor, sees **This profile is private.** for a private profile. A public profile with activity hidden still shows the name, join date, counts, bio, and links.
- The owner can set a display name, a plain-text bio, and one ordered list of up to 20 links. Known platforms are rebuilt to a standard `https` URL. Any other host must pass the custom-website checks. Those checks lower scam risk. They cannot guarantee that a site is safe. The public profile shows each link as its site name, in one wrapping row. The owner sees that same page, then **Edit profile** in the top right corner to change the display name, bio, links, and privacy. **Save profile** writes those fields together.
- Translation panels link every candidate author name to that author's profile, including for signed-out viewers. Study still has no profile links.
- The profile lists translated works with the Browse post card and the R-18 placeholder. Moderators also see deleted contributions and restriction history, and can clear another user's bio and links. That action writes `clear_profile`.
- Migration `0014_public_profiles.sql` adds the profile columns, links, and rate-limit table. See the addendum in [ADR 0008](../adr/0008-roles-deletion-and-restrictions.md), [PRIVACY.md](../PRIVACY.md), and [STORE.md](../STORE.md).

## Prerequisites

- Node 24 and pnpm 12. From the repo root: `pnpm install`.
- Current Chrome or Chromium, and Firefox.
- Copy `.env.example` to `.env`. Set `WXT_USE_MOCK=false` and `WXT_API_BASE_URL=http://localhost:8787` for remote profile checks.
- Local D1: `pnpm api:migrate:local` and `pnpm api:seed:local`. This step adds migration `0014`. Then `pnpm api:dev`. Rebuild after changing `.env`.
- Production builds: `pnpm build` (`.output/chrome-mv3`) and `pnpm build:firefox` (`.output/firefox-mv2`).
- Mock review: `pnpm build:mock` (`.output/chrome-mv3-mock`) or `pnpm dev:mock`.
- Remote checks need two signed-in accounts: one author and one moderator. A Pixiv account is not required.

## Validate in Chrome

1. `pnpm build`. Open `chrome://extensions`, enable Developer mode, and choose **Load unpacked**. Select `.output/chrome-mv3`.
2. Sign in from the popup and open **My profile**. The page should look like a public profile, with **Edit profile** in the top right corner, a private default, and the activity and works lists.
3. Click **Edit profile**. Set a display name and a bio, paste `https://twitter.com/Example_1?s=20`, and press Enter or **Add**. Add `https://studio.example.com/` the same way. The X link should become `https://x.com/Example_1`. Drag to reorder if you added more than one link. **Save profile** should store the display name, bio, links, and privacy together. The page should show the bio and the site names in one row. Turn on **Public profile** from **Edit profile** again if needed.
4. Sign out, or use a private window with the same unpacked build. Open a Translation panel on an artwork that has that author's translation. The author name should open the public profile. Bio and site-name links should appear. Activity and works should appear unless **Hide my activity and translated works** is on.
5. Turn the profile back to private. The signed-out or other-user view should say **This profile is private.**
6. As a moderator, open that author's profile. The full profile, deleted contributions, and restriction history should appear. **Clear bio and links** should empty those fields. The moderation Log tab should show **Clear bio and links**.
7. Switch to **Study**. Open a region. There should be no profile link.
8. Switch the popup to **Disabled**. The overlay should disappear.
9. Optional mock check: `pnpm build:mock`, load `.output/chrome-mv3-mock`, edit `profile.html?user=you`, then open a fixture author from the panel. That author profile should be private.
10. Optional: `pnpm test` and `pnpm e2e`. Automated tests use local D1 or fixtures. They do not call a deployed Worker or live Pixiv.

## Validate in Firefox

1. `pnpm build:firefox`.
2. Open `about:debugging#/runtime/this-firefox`.
3. Choose **Load Temporary Add-on** and select `.output/firefox-mv2/manifest.json`.
4. Repeat the Chrome checks: private default, public profile, hidden activity, bio and links, panel author links, moderator lists, clear bio and links, Study with no profile link, and Disabled drawing nothing.
5. Firefox may warn that the add-on has no extension id, and the production build logs a data-collection warning. Temporary loading should still succeed. The profile page URL uses the temporary add-on's internal id.

## Pixiv URLs

- Live validation artwork: `https://www.pixiv.net/en/artworks/127177883`.
- Same artwork without a language prefix: `https://www.pixiv.net/artworks/127177883`.
- Playwright still uses the saved `111` fixture. That id is for automated tests, not live Pixiv pages.
- Not an artwork: `https://www.pixiv.net/en/` and `https://www.pixiv.net/en/users/<id>`. The overlay should not appear.

## Expected results

- New and existing profiles start private. The owner can publish the profile or hide activity and works.
- Signed-out visitors can open a public profile. A private profile stays hidden from everyone except the owner and moderators.
- Bio text is shown as text. Known-platform links are reformatted. The profile shows site names in one wrapping row. Custom websites open with `noopener noreferrer nofollow ugc`.
- Moderators see deleted contributions and restriction history. Clearing bio and links is logged.
- Study has no profile links. Disabled draws nothing.

## Known limitations

- Shareable profile links are out of scope.
- Mastodon URLs are accepted only as custom websites and are shown by hostname.
- Custom-website checks lower scam risk. They cannot guarantee that a site is safe.
- Reporting a user's bio or profile links is a follow-up.
- Mock builds keep the local profile on this device. Fixture authors stay private. Mock cannot clear a profile.
