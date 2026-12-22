# Step 18: Correctness and security fixes

- Branch: `step/18-correctness`
- Status: Ready for review

## What changed

- The remaining roadmap was revised. Region tags moved to Follow-ups. User profiles are step 21 and Display names are step 22, so the display name is edited on the profile page. Steps 23 to 25 are the icon, landing page, and release prep.
- Content-script actions ignore a response after you leave the artwork, so a late submit or delete cannot cancel the next artwork's regions. Failed region and translation reads are not cached as empty lists. Overlapping votes keep the latest click. The detector poll re-scans images only when the URL changes. Study splits languages without spaces into words, and a one-word translation is not offered as a puzzle.
- Auth messages are accepted only from extension pages. Session replies omit the token. The account draft no longer stores the password.
- Sign-in lockout counts each attempt in one statement. The Worker returns JSON with CORS headers when a request throws. Moderation writes and their audit rows run together. Vote clears count toward the hourly limit. A password reset also deletes that user's sessions. Apply `pnpm api:migrate:local` so D1 gains `vote_writes` and the `sessions(user_id)` index.

## Prerequisites

- Node 24 and pnpm 12. From the repo root: `pnpm install`.
- Current Chrome or Chromium, and Firefox.
- Copy `.env.example` to `.env` so `WXT_API_BASE_URL` is `http://localhost:8787`. Production builds need that file.
- Remote review: run `pnpm api:migrate:local`, `pnpm api:seed:local`, and `pnpm api:dev`. Leave the Worker running.
- Fixture review without the Worker: `pnpm build:mock` or `pnpm build:mock:firefox`.
- Production builds: `pnpm build` (`.output/chrome-mv3`) and `pnpm build:firefox` (`.output/firefox-mv2`).
- A Pixiv account is not required. Public artwork pages are enough.

## Validate in Chrome

1. Run `pnpm build`. Open `chrome://extensions`, enable Developer mode, and choose **Load unpacked**. Select `.output/chrome-mv3`.
2. Open the popup. Type a username and a password, then close the popup and open it again. The username should still be filled. The password should be empty.
3. Sign in. Close the popup and open it again. **Signed in as** that username should appear.
4. Start `pnpm api:dev` if needed. Open `https://www.pixiv.net/en/artworks/127177883` in Translation. Hover a region: the translation should appear. Click it, vote, then open another artwork from the same tab before the vote finishes if you can. The second artwork should still show its own regions.
5. Switch to Study on mock artwork `333` (`pnpm build:mock`, load `.output/chrome-mv3-mock`). The first region should still open a word-order game. Artwork `111` English is the single word **Hello**, so Study should say there is no translation to practice.
6. Sign in with the wrong password five times, then try the right password. The popup should say there were too many attempts.
7. Reset a password with `pnpm api:hash-password` as in the step 14 guide. After applying the SQL, an old session for that user should no longer work. Sign in with the new password.
8. Switch to **Disabled**. The overlay should disappear.
9. Optional: `pnpm test`. Automated tests cover the navigation race, a failed translation retry, overlapping vote sequence numbers, concurrent lockout, a cleared vote counting toward the rate limit, a malformed Worker path, and the password-reset SQL.

## Validate in Firefox

1. Run `pnpm build:firefox`.
2. Open `about:debugging#/runtime/this-firefox`.
3. Choose **Load Temporary Add-on** and select `.output/firefox-mv2/manifest.json`.
4. Repeat the Chrome checks: empty password after reopening the popup, stay signed in, hover and vote, Study on a multi-word translation, lockout, password reset, and Disabled drawing nothing.
5. Firefox may warn that the add-on has no extension id, and the production build logs a data-collection warning. Temporary loading should still succeed.

## Pixiv URLs

- Remote review against local D1, after seeding: `https://www.pixiv.net/en/artworks/127177883`.
- Same artwork without a language prefix: `https://www.pixiv.net/artworks/127177883`.
- Not an artwork: `https://www.pixiv.net/en/`. The overlay should not appear.
- Fixture review with a mock build: `111` and `333`. Playwright still uses the saved fixtures.

## Expected results

- Leaving an artwork while a request is in flight does not leave the next artwork without regions.
- A failed translation load can be retried by hovering again.
- The popup does not keep the password after it closes. The session token stays in extension storage and is not returned on auth messages.
- Five failed sign-ins lock the username. A password reset signs that user out.
- Disabled still draws nothing.
- `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`, `pnpm build:firefox`, `pnpm check:bundle`, and `pnpm e2e` exit 0. The two production builds need `WXT_API_BASE_URL`.

## Known limitations

- Client refactor is step 19. Worker hardening is step 20. User profiles are step 21. Display names are step 22.
- Region tags are a follow-up, not a scheduled step.
- Study distractor word lists are still only `en`, `es`, and `pt`.
- The vote rate limit still checks the count and then writes, so a parallel burst can exceed 60. IP and submission rate limits stay follow-ups.
