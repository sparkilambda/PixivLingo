# Step 19: Client refactor

- Branch: `step/19-client-refactor`
- Status: Ready for review

## What changed

- `src/content/index.ts` only starts the controller. Page state lives in `controller.ts`. Detector, tracker, and overlay for one artwork live in `page-session.ts` with an `AbortController`. Loads, votes, submits, and moderation live in `content/actions/`. Overlay props come from the pure `toOverlayProps` helper.
- Overlay interaction is a discriminated union. `resetPage()` clears it. Own candidates are derived with `isOwnAuthor`. Mock submissions use the exported `MOCK_AUTHOR_ID`.
- Scroll and resize reuse the same handlers. Region hotspots are memoized. Overlay document listeners are not re-attached on every frame.
- Messages are split into protocol, guards, router, and client modules. Providers return `Result`. Shared guards live in `src/lib/guards.ts`.
- Storage keys live in one `KEYS` object. A stored legacy `preferredLanguage` is copied once into `preferredLanguages`.
- The popup Account section uses `useAccount()`. Username and password fields are shared. Language reordering writes storage on pointer up. The account draft is restored once.
- Translation, Study, and submit panels share `PanelShell`. Opening a panel moves focus into it. Closing returns focus to the region. Results and errors use live regions.
- ESLint uses `recommendedTypeChecked` and forbids `as` casts.
- Artwork image detection accepts Pixiv's login-only filenames, which insert a 32-character token after the illust id. Without that, those posts collected no images, so **Add region** never appeared.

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
2. Open the popup. Confirm Mode, Languages, and Account still work. Add Portuguese if it is missing, then drag a language by its handle and release. Reload the popup: the new order should still be there. Closing the popup during a drag should not save a half-finished order.
3. Type a username on the sign-in form, close the popup, and open it again. The username should still be filled. The password should be empty.
4. Start `pnpm api:dev` if needed. Open `https://www.pixiv.net/en/artworks/127177883` in Translation. Hover a region: the translation should appear. Click it: focus should move into the panel. Close the panel: focus should return to the region. Vote, add a translation, and draw a new region as before.
5. Switch to Study. Hover should show nothing. Click a region: the word-order game should open and take focus. Escape or Close should return focus to the region.
6. Switch to **Disabled**. The overlay should disappear, and the page should have no PixivLingo markers.
7. Sign in to Pixiv if needed, then open a login-only artwork such as `https://www.pixiv.net/en/artworks/153371298`. The image should be visible, **Add region** should appear, and `<html>` should have `data-pixiv-lingo-pages` of at least `1`.
8. Optional fixture review: `pnpm build:mock`, load `.output/chrome-mv3-mock`, and open artwork `111` or `333`. Translation, Study, submit, and Disabled should match the earlier steps.
9. Optional: `pnpm test` and `pnpm e2e`. Automated tests cover the content-script split, overlay focus, language reorder on pointer up, hashed login-only image URLs, and the existing Translation, Study, and Disabled flows.

## Validate in Firefox

1. Run `pnpm build:firefox`.
2. Open `about:debugging#/runtime/this-firefox`.
3. Choose **Load Temporary Add-on** and select `.output/firefox-mv2/manifest.json`.
4. Repeat the Chrome checks: popup languages and account draft, hover and click, panel focus, Study, and Disabled drawing nothing.
5. Optional fixture review: `pnpm build:mock:firefox` and load `.output/firefox-mv2-mock/manifest.json`.
6. Firefox may warn that the add-on has no extension id, and the production build logs a data-collection warning. Temporary loading should still succeed.

## Pixiv URLs

- Remote review against local D1, after seeding: `https://www.pixiv.net/en/artworks/127177883`.
- Same artwork without a language prefix: `https://www.pixiv.net/artworks/127177883`.
- Login-only artwork, after signing in to Pixiv: `https://www.pixiv.net/en/artworks/153371298`.
- Not an artwork: `https://www.pixiv.net/en/`. The overlay should not appear.
- Fixture review with a mock build: `111` and `333`. Playwright still uses the saved fixtures.

## Expected results

- Translation, Study, and Disabled behave as they did after step 18.
- Opening a region panel moves keyboard focus into it. Closing returns focus to the region.
- Language order is saved when the pointer is released.
- Disabled still draws nothing, edits nothing else on the page, and fetches no translations.
- A login-only artwork shows **Add region** once the image is visible. Signed out, Pixiv hides that image, so the overlay stays empty.
- `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`, `pnpm build:firefox`, and `pnpm e2e` exit 0. The two production builds need `WXT_API_BASE_URL`.

## Known limitations

- Worker hardening is step 20. User profiles are step 21. Display names are step 22.
- Region tags are a follow-up, not a scheduled step.
- Study distractor word lists are still only `en`, `es`, and `pt`.
