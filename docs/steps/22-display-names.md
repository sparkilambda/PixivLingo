# Step 22: Display names

- Branch: `step/22-display-names`
- Status: Ready for review

## What changed

- A signed-in user can set a public display name on their profile page. Until they do, translations show the username.
- `PUT /v1/users/:id/display-name` lets only that user set or clear the name. A timed-out or banned user cannot change it. Names are unique, including against other users' usernames. Changes are limited to 5 per rolling hour.
- Translation reads return `authorName`: the display name, otherwise the username, otherwise the raw author id for seeded rows. The Translation panel shows that name.
- Sign-up rejects a username that matches someone else's display name.
- Mock builds store the local `you` display name in `local:mockDisplayName`. There is no uniqueness check and no rate limit in mock.
- This step adds D1 migration `0007_display_names.sql`.

## Prerequisites

- Node 24 and pnpm 12. From the repo root: `pnpm install`.
- Current Chrome or Chromium, and Firefox.
- Copy `.env.example` to `.env`. For local Remote review, set `WXT_API_BASE_URL=http://localhost:8787`, then run `pnpm api:migrate:local`, `pnpm api:seed:local`, and `pnpm api:dev`. Rebuild after changing `.env`. Apply the new migration even if you already migrated for step 21.
- Production builds: `pnpm build` (`.output/chrome-mv3`) and `pnpm build:firefox` (`.output/firefox-mv2`).
- Mock review: `pnpm build:mock` (`.output/chrome-mv3-mock`) or `pnpm dev:mock`.
- A Pixiv account is not required. Public artwork pages are enough.
- Remote display-name checks need a signed-in account. A second account is useful for the taken-name check.

## Validate in Chrome

1. `pnpm build`. Open `chrome://extensions`, enable Developer mode, and choose **Load unpacked**. Select `.output/chrome-mv3`.
2. Sign in from the popup. Open **My profile**. The heading should be your username, with `@username` under it. Submit a translation first if you want: that should still work before you pick a display name.
3. Set a display name such as `Reader`. The heading should change to that name. **Clear** should restore the username.
4. Open `https://www.pixiv.net/en/artworks/127177883` in Translation. Click a region that has your translation. The author line should show the display name, or the username if you cleared it. It should not show the raw user id.
5. Try a name that is too short, or that uses emoji. The form should say the name is invalid.
6. Optional: sign in as a second account and try the first account's display name, or the first account's username. The form should say the name is taken.
7. Optional: change the name six times within an hour. The sixth change should say to try later.
8. Switch to **Study**. Open a region. There should be no profile link.
9. Switch the popup to **Disabled**. The overlay should disappear.
10. Optional mock check: `pnpm build:mock`, load `.output/chrome-mv3-mock`, open `profile.html?user=you`, set a display name, add a translation on `https://www.pixiv.net/en/artworks/127177883`, then reopen the region. The new translation should show that display name.
11. Optional: `pnpm test` and `pnpm e2e`. Automated tests use local D1 or fixtures. They do not call a deployed Worker or live Pixiv.

## Validate in Firefox

1. `pnpm build:firefox`.
2. Open `about:debugging#/runtime/this-firefox`.
3. Choose **Load Temporary Add-on** and select `.output/firefox-mv2/manifest.json`.
4. Repeat the Chrome checks: set and clear a display name, see it on a Translation card, Study with no profile link, and Disabled drawing nothing.
5. Firefox may warn that the add-on has no extension id, and the production build logs a data-collection warning. Temporary loading should still succeed. The profile page URL uses the temporary add-on's internal id.

## Pixiv URLs

- Live validation artwork: `https://www.pixiv.net/en/artworks/127177883`.
- Same artwork without a language prefix: `https://www.pixiv.net/artworks/127177883`.
- Playwright still uses the saved `111` and `333` fixtures. Those ids are for automated tests, not live Pixiv pages.
- Not an artwork: `https://www.pixiv.net/en/` and `https://www.pixiv.net/en/users/<id>`. The overlay should not appear.

## Expected results

- A signed-in user can set, change, and clear a display name on **My profile**.
- Until a display name is set, the profile heading and the Translation panel show the username.
- After a display name is set, the Translation panel shows that name instead of the raw author id.
- Submitting still works before a display name is chosen.
- A moderator viewing another user's profile sees the name and cannot edit it.
- Study still hides other translations and has no profile link.
- Disabled still draws nothing and does not fetch.
- `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`, `pnpm build:firefox`, and `pnpm e2e` exit 0.

## Known limitations

- Moderators cannot reset another user's display name.
- There is no reserved or offensive word list.
- The hourly limit is only meant to stop rapid spam. There is no longer cooldown.
- A non-moderator still cannot open another user's profile.
- Mock display names exist only for `you`.
- Playwright covers Chromium only, still uses Mock, and checks that a saved mock display name appears on a submitted translation.
