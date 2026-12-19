# Step 04: Data model and mock provider

- Branch: `step/04-mock-provider`
- Status: Ready for review

## What changed

- Types in `src/lib/types.ts`: `NormalizedBox`, `TextRegion` (including `original`), `TranslationCandidate`, `Token`, `TranslationDraft`, and `UserKnowledge`.
- `TranslationProvider` in `src/lib/provider/types.ts`, matching [ARCHITECTURE.md](../ARCHITECTURE.md).
- Fixture posts in `src/fixtures/posts.ts` for artworks `111` (one page), `333` (three pages), and `127177883` (two pages). No image bytes.
- `MockProvider` in `src/lib/provider/mock.ts` serves those posts. An unknown illust or region returns `[]`. Candidates are ordered by score descending, with ties broken by candidate id. `submit` and `rate` resolve without storing anything. `getKnowledge` returns `{ entries: [] }`.
- Unit tests cover fixture integrity, a missing illust, language fallback data, and score order. The background worker and content script are unchanged.

## Prerequisites

- Node 24 and pnpm 12. From the repo root: `pnpm install`.
- Current Chrome or Chromium, and Firefox.
- Production builds: `pnpm build` (`.output/chrome-mv3`) and `pnpm build:firefox` (`.output/firefox-mv2`).
- A Pixiv account is not required.
- If `pnpm dev` or `pnpm dev:firefox` cannot find the browser, add an untracked `web-ext.config.ts` with `binaries.chrome` and `binaries.firefox` pointing at the local executables. Do not commit that file.

## Validate in Chrome

1. `pnpm install`, then `pnpm test`. The new tests in `src/fixtures/posts.test.ts` and `src/lib/provider/mock.test.ts` should pass.
2. `pnpm build`.
3. Open `chrome://extensions`, enable Developer mode, and choose **Load unpacked**.
4. Select `.output/chrome-mv3`.
5. Open the popup and choose **Study**. Reload the popup: Study should still be selected.
6. Open a single-image artwork. In DevTools, inspect `<html>`. It should still have `data-pixiv-lingo-mode="study"`, `data-pixiv-lingo-illust`, and `data-pixiv-lingo-pages`. No overlay or translation text should appear.
7. Switch the popup to **Disabled**. Those markers should disappear.
8. Open `src/fixtures/posts.ts` and confirm the three posts, the fallback cases on `333`, and the placeholder text on `127177883`.

## Validate in Firefox

1. `pnpm build:firefox`.
2. Open `about:debugging#/runtime/this-firefox`.
3. Choose **Load Temporary Add-on** and select `.output/firefox-mv2/manifest.json`.
4. Repeat the Chrome checks: popup persistence, artwork markers in Study, Disabled removing the markers, and no overlay.
5. Firefox may warn that the add-on has no extension id, and the production build logs a data-collection warning. Temporary loading should still succeed.

## Pixiv URLs

This step does not change the page. These URLs are only for confirming that step 03 detection still works.

- Single image: `https://www.pixiv.net/en/artworks/<id>` where the page shows one image.
- Multi-page: `https://www.pixiv.net/en/artworks/<id>` where the first view shows one image and a control to reveal the rest.
- The mock post for later hand checks: `https://www.pixiv.net/en/artworks/127177883`. Its fixture regions are placeholders and will not line up with the real artwork.
- Not an artwork: `https://www.pixiv.net/en/` and `https://www.pixiv.net/en/users/<id>`.

## Expected results

- `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`, and `pnpm build:firefox` exit 0.
- The popup and the step 03 markers behave as they did after step 03.
- Disabled still draws nothing and fetches nothing.
- Fixture post `111` has English, Spanish, and Portuguese on one region. Post `333` has a region with English but no Spanish, a region with only Portuguese, and two English candidates with the same score. Post `127177883` has two pages and a region on each page.

## Known limitations

- Nothing on the page reads the mock provider yet. Messaging from the content script to the background worker starts with the overlay in step 05.
- Preferred-language fallback, hover, and click UI are step 06. The fixtures only supply the data those paths need.
- Tokenization is step 07. `Token` is only a type in this step.
- `submit` and `rate` do not persist. Persistence is steps 06, 10, and 11.
- Regions for `127177883` use placeholder text and boxes. Replace them when the real geometry is known. Automated tests do not open live Pixiv.
- Playwright covers Chromium only. Firefox is checked by hand.
