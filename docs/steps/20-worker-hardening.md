# Step 20: Worker hardening

- Branch: `step/20-worker-hardening`
- Status: Ready for review

## What changed

- The Worker shares HTTP helpers and imports roles, restriction kinds, moderation flags, and box parsing from `src/lib`. A route table declares whether each route is public, signed-in, or moderator-only, and the session user is resolved once per request.
- Translations for a missing region return 404. Creating a translation returns `{ regionId, candidateId }`. `GET /v1/auth/session` returns the extended `expiresAt`, and the extension stores that value.
- The Worker computes `no_translation` and `long_text` and merges them with the client's flags. See the addendum in [ADR 0006](../adr/0006-submissions-and-moderation-flags.md).
- An hourly cron deletes expired sessions and stale sign-in failure rows. See the addendum in [ADR 0005](../adr/0005-remote-api-and-sessions.md). The local Worker name is `pixiv-lingo-api-dev`.

## Prerequisites

- Node 24 and pnpm 12. From the repo root: `pnpm install`.
- Current Chrome or Chromium, and Firefox.
- Copy `.env.example` to `.env` so `WXT_API_BASE_URL` is `http://localhost:8787`. Production builds need that file.
- Remote review: run `pnpm api:migrate:local`, `pnpm api:seed:local`, and `pnpm api:dev`. Leave the Worker running. This step adds no D1 migration.
- Production builds: `pnpm build` (`.output/chrome-mv3`) and `pnpm build:firefox` (`.output/firefox-mv2`).
- A Pixiv account is not required. Public artwork pages are enough.

## Validate in Chrome

1. Run `pnpm api:dev`. `GET http://localhost:8787/health` should return `{"ok":true}`. `GET http://localhost:8787/v1/illusts/333/regions/missing/translations` should return 404 `{"error":"not_found"}`.
2. Run `pnpm build`. Open `chrome://extensions`, enable Developer mode, and choose **Load unpacked**. Select `.output/chrome-mv3`.
3. Sign in from the popup. Close the popup and open it again. **Signed in as** that username should still appear.
4. Open `https://www.pixiv.net/en/artworks/127177883` in Translation. Hover a region, click it, vote, add a translation, and draw a new region. Those flows should match step 19.
5. Switch to Study, then to **Disabled**. Study should still open the word-order game. Disabled should draw nothing.
6. Optional: `pnpm test`. Automated tests cover session expiry and extension, audit rows for restrict, lift, and author delete, a malformed Worker path, server-computed flags, and the cleanup of expired sessions.

## Validate in Firefox

1. Run `pnpm build:firefox`.
2. Open `about:debugging#/runtime/this-firefox`.
3. Choose **Load Temporary Add-on** and select `.output/firefox-mv2/manifest.json`.
4. Repeat the Chrome checks: stay signed in, hover and vote, add a translation, Study, and Disabled drawing nothing.
5. Firefox may warn that the add-on has no extension id, and the production build logs a data-collection warning. Temporary loading should still succeed.

## Pixiv URLs

- Remote review against local D1, after seeding: `https://www.pixiv.net/en/artworks/127177883`.
- Same artwork without a language prefix: `https://www.pixiv.net/artworks/127177883`.
- Not an artwork: `https://www.pixiv.net/en/`. The overlay should not appear.

## Expected results

- Translation, Study, and Disabled behave as they did after step 19.
- Sign-in, votes, submissions, and moderation still work against the local Worker.
- A missing region returns 404 from the translations route.
- Disabled still draws nothing, edits nothing else on the page, and fetches no translations.
- `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`, and `pnpm build:firefox` exit 0. The two production builds need `WXT_API_BASE_URL`.

## Known limitations

- User profiles are step 21. Display names are step 22.
- Duplicate detection is still client-side. Server-side duplicate search stays a follow-up.
- Region tags are a follow-up, not a scheduled step.
- Deployed staging and production Workers need a new deploy before the cron and the response changes are live there.
