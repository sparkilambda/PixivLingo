# Step 21: User profiles

- Branch: `step/21-user-profiles`
- Status: Ready for review

## What changed

- A new unlisted extension page, `profile.html`, shows a user's username, join date, region and translation counts, current restriction, and recent activity with artwork links. The page is visible only to that user and to moderators. See the addendum in [ADR 0008](../adr/0008-roles-deletion-and-restrictions.md).
- `GET /v1/users/:id/profile` returns 403 unless the caller is that user or a moderator. A regular user cannot probe for unknown ids.
- The popup Account section links to **My profile** when signed in.
- For a moderator, the author name on a Translation candidate opens that user's profile. Time out, ban, and lift moved from the panel to the profile. Translation reads no longer return `authorRestriction`.
- Mock builds serve a profile for the local user `you` from `local:mockSubmissions`. Mock still cannot time out or ban anyone.
- Study still has no delete or moderator actions, and it has no profile links.

## Prerequisites

- Node 24 and pnpm 12. From the repo root: `pnpm install`.
- Current Chrome or Chromium, and Firefox.
- Copy `.env.example` to `.env`. For local Remote review, set `WXT_API_BASE_URL=http://localhost:8787`, then run `pnpm api:migrate:local`, `pnpm api:seed:local`, and `pnpm api:dev`. Rebuild after changing `.env`. This step adds no D1 migration.
- Production builds: `pnpm build` (`.output/chrome-mv3`) and `pnpm build:firefox` (`.output/firefox-mv2`).
- Mock review: `pnpm build:mock` (`.output/chrome-mv3-mock`) or `pnpm dev:mock`.
- A Pixiv account is not required. Public artwork pages are enough.
- Remote profile checks need two signed-in accounts: one author and one moderator.

## Validate in Chrome

1. `pnpm build`. Open `chrome://extensions`, enable Developer mode, and choose **Load unpacked**. Select `.output/chrome-mv3`.
2. Sign in from the popup. **My profile** should appear. Click it. A tab should open `profile.html` for your user id and show your username, join date, counts, and recent activity.
3. Open the same profile URL while signed out, or as a different non-moderator account. The page should ask you to sign in, or say you cannot view this profile.
4. Open `https://www.pixiv.net/en/artworks/127177883` in Translation. Click a region. The author line should stay plain text. **Time out**, **Ban**, and **Lift** should be absent.
5. Promote a second account locally:

   ```sh
   pnpm exec wrangler d1 execute pixiv-lingo-local --local --config worker/wrangler.toml --command "UPDATE users SET role = 'moderator' WHERE email = 'YOUR_EMAIL';"
   ```

   Reopen the popup after promoting so the stored session picks up the new role. A session check from the last 30 seconds is reused, so wait that long or sign out and sign in again.

6. As the moderator, click a region that has the author's translation. The author name should be a link. Click it. The author's profile should open. Time out the author for 1 day. The profile should show **Timed out until** a local date and time, and **Lift**.
7. Sign back in as the author and submit. The form should say you can submit again after that time. Open **My profile**. The same timeout should appear, without moderator buttons.
8. As the moderator, **Ban** the author from the profile, then **Lift**. The author should be able to submit again after the lift.
9. Switch to **Study**. Open a region. There should be no **Delete**, no moderator actions, and no profile link.
10. Switch the popup to **Disabled**. The overlay should disappear.
11. Optional mock check: `pnpm build:mock`, load `.output/chrome-mv3-mock`, add a translation on `https://www.pixiv.net/en/artworks/127177883`, then open the extension's `profile.html?user=you`. The page should show username `you`, **Local mock account**, the new counts, and an artwork link.
12. Optional: `pnpm test` and `pnpm e2e`. Automated tests use local D1 or fixtures. They do not call a deployed Worker or live Pixiv.

## Validate in Firefox

1. `pnpm build:firefox`.
2. Open `about:debugging#/runtime/this-firefox`.
3. Choose **Load Temporary Add-on** and select `.output/firefox-mv2/manifest.json`.
4. Repeat the Chrome checks: **My profile**, a forbidden profile, moderator author link, timeout and ban from the profile, Study with no profile link, and Disabled drawing nothing.
5. Firefox may warn that the add-on has no extension id, and the production build logs a data-collection warning. Temporary loading should still succeed. The profile page URL uses the temporary add-on's internal id.

## Pixiv URLs

- Live validation artwork: `https://www.pixiv.net/en/artworks/127177883`.
- Same artwork without a language prefix: `https://www.pixiv.net/artworks/127177883`.
- Playwright still uses the saved `111` and `333` fixtures. Those ids are for automated tests, not live Pixiv pages.
- Not an artwork: `https://www.pixiv.net/en/` and `https://www.pixiv.net/en/users/<id>`. The overlay should not appear.

## Expected results

- A signed-in user can open **My profile** and see their own username, join date, counts, restriction, and recent activity.
- A moderator can open another user's profile from the Translation panel and can time out, ban, or lift from that page.
- A regular user cannot open someone else's profile. A signed-out remote visitor is asked to sign in from the popup.
- The Translation panel no longer shows **Time out**, **Ban**, or **Lift**.
- Study still hides other translations and has no delete, moderator, or profile actions.
- Disabled still draws nothing and does not fetch.
- `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`, `pnpm build:firefox`, and `pnpm e2e` exit 0.

## Known limitations

- Display names are step 22. Until then the profile and the panel show the username, or the raw author id on a translation card.
- A non-moderator cannot open another user's profile.
- Recent activity is the newest 20 items. There is no pagination.
- There is no viewer for `moderation_actions`.
- Mock profiles exist only for `you`. Moderator actions stay remote only.
- Playwright covers Chromium only, still uses Mock, and checks the local `you` profile after a submission.
