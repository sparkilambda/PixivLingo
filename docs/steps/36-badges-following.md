# Step 36: Achievements and following

- Branch: `step/36-badges-following`
- Status: Ready for review

## What changed

- Profiles show automatic achievements with levels and a permanent unlock history. **Translator** uses the letter **T** and unlocks at 1, 10, 50, 100, 500, and 1000 translations. **Region finder** uses the letter **R** and unlocks at 1, 10, 50, 100, and 500 regions. Each badge is a CSS circle with that letter and a level marker such as **x1**. Hover or keyboard focus opens a card with the title, description, and history. Nobody awards an achievement by hand. Deleting content later does not revoke an unlock.
- A moderator profile shows a **Moderator** tag next to the name. That tag is separate from achievements.
- A signed-in user can **Follow** or **Following** another user from that user's profile. Following yourself is rejected. A private profile the viewer cannot see cannot be followed. A restricted user cannot follow, and can still unfollow. Each user can follow at most 1,000 people.
- The profile shows follower and following counts whenever the profile is visible, including a public profile with activity hidden. The Worker does not publish follower or following lists.
- **Translated** and **Recent translations** on Browse show **From people I follow** when the viewer is signed in. The filter keeps translations by followed users whose profile is public with activity shown. Moderators see translations from everyone they follow.
- Migration `0015_follows.sql` adds the `follows` table. Migration `0016_achievements.sql` adds `achievement_unlocks` and backfills unlocks from existing undeleted contributions. See [PRIVACY.md](../PRIVACY.md) and [ARCHITECTURE.md](../ARCHITECTURE.md).

## Prerequisites

- Node 24 and pnpm 12. From the repo root: `pnpm install`.
- Current Chrome or Chromium, and Firefox.
- Copy `.env.example` to `.env`. Set `WXT_USE_MOCK=false` and `WXT_API_BASE_URL=http://localhost:8787`.
- Local D1: `pnpm api:migrate:local` and `pnpm api:seed:local`. This step adds migrations `0015` and `0016`. The achievements backfill skips fixture authors that are not rows in `users`. Then `pnpm api:dev`. Rebuild after changing `.env`.
- Production builds: `pnpm build` (`.output/chrome-mv3`) and `pnpm build:firefox` (`.output/firefox-mv2`).
- Mock review: `pnpm build:mock` (`.output/chrome-mv3-mock`) or `pnpm dev:mock`. The mock cannot follow.
- Remote checks need two signed-in accounts. Make one of them a moderator if you want to check the moderator tag and the moderator Browse filter. A Pixiv account is not required.

## Validate in Chrome

1. `pnpm build`. Open `chrome://extensions`, enable Developer mode, and choose **Load unpacked**. Select `.output/chrome-mv3`.
2. Sign in as the first account and open **My profile**. The page should show follower and following counts. After that account adds a region, a **Region finder** badge with **R** and **x1** should appear. After a translation, a **Translator** badge with **T** and **x1** should appear. Hover or focus a badge. The card should show the title, description, and **Level 1 unlocked on** with an artwork link. A moderator account should also show the **Moderator** tag next to the name.
3. Make the first account's profile public. Sign in as the second account, open the first account's profile from a Translation panel author name, and click **Follow**. The button should change to **Following**, and the follower count should increase. Click **Following** to unfollow.
4. Open **Browse**. **From people I follow** should appear on **Translated** and **Recent translations**. Follow the first account again, add a translation as that account if needed, then turn the filter on. Only that followed author's public translations should remain. Turn the first account's profile private, or hide its activity. The second account's filtered lists should drop those translations. A moderator who follows that account should still see them.
5. With the first account private, the second account should see **This profile is private.** and should not be able to follow it.
6. Sign out. The public profile should still show counts and achievements, with no **Follow** button. If that profile hides activity, the achievement card should still show unlock dates and should not show artwork links. Browse should hide **From people I follow**.
7. Switch the popup to **Disabled**. The overlay should disappear. **Browse** and profiles should still open.
8. Optional mock check: `pnpm build:mock`, load `.output/chrome-mv3-mock`, and open `profile.html?user=you`. Counts should be 0 followers and 0 following. There should be no **Follow** button. After a mock region or translation, the matching achievement should appear. Browse should not show **From people I follow**.
9. Optional: `pnpm test`. Automated tests use local D1 or fixtures. They do not call a deployed Worker or live Pixiv.

## Validate in Firefox

1. `pnpm build:firefox`.
2. Open `about:debugging#/runtime/this-firefox`.
3. Choose **Load Temporary Add-on** and select `.output/firefox-mv2/manifest.json`.
4. Repeat the Chrome checks: achievements and the moderator tag, follow and unfollow, follower and following counts, the Browse filter, private-profile refusal, signed-out Browse without the checkbox, and Disabled drawing nothing.
5. Firefox may warn that the add-on has no extension id, and the production build logs a data-collection warning. Temporary loading should still succeed. Profile and Browse URLs use the temporary add-on's internal id.

## Pixiv URLs

- Live validation artwork: `https://www.pixiv.net/en/artworks/127177883`.
- Same artwork without a language prefix: `https://www.pixiv.net/artworks/127177883`.
- Playwright still uses the saved `111` fixture. That id is for automated tests, not live Pixiv pages.
- Not an artwork: `https://www.pixiv.net/en/` and `https://www.pixiv.net/en/users/<id>`. The overlay should not appear.

## Expected results

- Achievements appear after the matching contributions, keep their unlock history, and stay after later deletions.
- A moderator profile shows the **Moderator** tag next to the name.
- A signed-in user can follow and unfollow a visible profile. Counts update. A private profile stays hidden and cannot be followed by a normal user.
- Browse can limit Translated and Recent translations to people the signed-in user follows, and that filter respects profile privacy.
- Mock builds show achievements from local submissions, zero follow counts, and no follow controls.

## Known limitations

- Achievement images are letter placeholders. Designed artwork is a follow-up.
- The **Region finder** title may change after the region terminology review.
- Follower and following lists are a follow-up.
- Achievements next to author names in Translation panels are a follow-up.
- Following from a Translation panel is a follow-up.
- Mock builds cannot follow, and they ignore the Browse following filter.
