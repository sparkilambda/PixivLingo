# Step 10: Submit translations

- Branch: `step/10-submit-translations`
- Status: Done

## What changed

- On an artwork in Translation or Study, **Add region** lets you draw a rectangle and enter the original Japanese text. A translation is a separate submit after the region exists, from the Translation panel or the Study panel.
- Submissions go through `TranslationProvider.submit`. Mock stores them in `local:mockSubmissions`. Remote posts to new authenticated Worker routes.
- The client sends `long_text`, `no_translation`, and `duplicate` flags. The server stores known flags and drops the rest. See [ADR 0006](../adr/0006-submissions-and-moderation-flags.md).

## Prerequisites

- Node 24 and pnpm 12. From the repo root: `pnpm install`.
- Current Chrome or Chromium, and Firefox.
- Production builds: `pnpm build` (`.output/chrome-mv3`) and `pnpm build:firefox` (`.output/firefox-mv2`).
- Mock review needs no API. For Remote, copy `.env.example` to `.env`, copy `worker/.dev.vars.example` to `worker/.dev.vars`, then run `pnpm api:migrate:local`, `pnpm api:seed:local`, and `pnpm api:dev`. Rebuild after creating `.env`.
- A Pixiv account is not required. Public artwork pages are enough.

## Validate in Chrome

1. `pnpm build`. Open `chrome://extensions`, enable Developer mode, and choose **Load unpacked**. Select `.output/chrome-mv3`.
2. Open the popup and set **Translation**. Leave **Data source** on **Mock**.
3. Open `https://www.pixiv.net/en/artworks/127177883`. Confirm **Add region** is visible.
4. Click **Add region**, drag a rectangle on the image, and submit original text that includes a line break. The form should ask only for the original. The new region should appear. Hover it: the translation is unavailable and the original is shown on two lines.
5. Scroll the page while the new-region form is open. The form and the pending box should move with the artwork. Click into the original-text field and press the arrow keys. The cursor should move. Pixiv should not change artwork or page.
6. Click the new region, choose **Add translation**, and submit an English sentence with a line break. Open the panel again and confirm the new candidate is listed on two lines. Also add a translation to a fixture region the same way.
7. Switch to **Study**. Click a region, choose **Add translation**, and submit. The Study panel should not list other translations while you add one. On a region whose picked translation has a line break, **Show answer** should keep that break.
8. Press Escape while drawing. Draw mode should cancel.
9. Switch **Data source** to **Remote** with the local API running. Sign out if you are signed in, draw a region, and submit. The form should ask you to sign in from the popup. Sign in, submit again, and confirm the region appears after the refetch.
10. Switch the popup to **Disabled**. The overlay and **Add region** should disappear.
11. Optional: `pnpm test` and `pnpm e2e`. Automated tests use local D1 or fixtures. They do not call a deployed Worker or live Pixiv.

## Validate in Firefox

1. `pnpm build:firefox`.
2. Open `about:debugging#/runtime/this-firefox`.
3. Choose **Load Temporary Add-on** and select `.output/firefox-mv2/manifest.json`.
4. Repeat the Chrome checks: draw a region with only the original, scroll while the form is open, arrow keys stay in the text field, add a translation after the region exists, Study **Add translation**, Escape cancels drawing, Remote asks for sign-in, and Disabled draws nothing.
5. Firefox may warn that the add-on has no extension id, and the production build logs a data-collection warning. Temporary loading should still succeed.

## Pixiv URLs

- Live validation artwork: `https://www.pixiv.net/en/artworks/127177883`.
- Same artwork without a language prefix: `https://www.pixiv.net/artworks/127177883`.
- Multi-page artwork if you want to draw on a later page after **Show all**: any public multi-page post.
- Playwright still uses the saved `111` and `333` fixtures. Those ids are for automated tests, not live Pixiv pages.
- Not an artwork: `https://www.pixiv.net/en/` and `https://www.pixiv.net/en/users/<id>`. **Add region** should not appear.

## Expected results

- A new region is submitted with its original text only. A translation is a later submit on that region.
- Original and translation text can span more than one line, and the overlay keeps those line breaks, including Study **Show answer**.
- An existing region can receive another translation in Translation and in Study.
- The new-region form follows the artwork when the page scrolls.
- After submit, the overlay refetches and shows the new region or candidate without a full browser restart.
- Mock keeps submissions after a reload of the artwork. Remote needs sign-in and a migrated local database.
- Disabled still draws nothing and does not fetch.
- `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`, `pnpm build:firefox`, and `pnpm e2e` exit 0.

## Known limitations

- You cannot edit, move, or delete a submitted region or translation.
- Duplicate detection is a client flag only. The server does not reject duplicates.
- Flags are stored and not shown. There is no moderation queue.
- Votes still stay on this device until step 11.
- Fixture boxes for `127177883` are placeholders and will not line up with the real artwork. Drawing a new box on the live image is the useful check.
- Playwright covers Chromium only, and still uses Mock. Firefox is checked by hand.
