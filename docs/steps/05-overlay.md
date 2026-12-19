# Step 05: Overlay rendering

- Branch: `step/05-overlay`
- Status: Ready for review

## What changed

- On an artwork in Translation or Study, the content script asks the background worker for `getRegions`. The worker answers from `MockProvider`. Only the worker talks to `TranslationProvider`.
- Regions render inside an open shadow root on `<pixiv-lingo-overlay>`. With debug off the boxes are invisible and clicks pass through to Pixiv. Pixel position comes from the normalized 0..1 box mapped onto the tracked image, including letterboxing.
- Boxes stay aligned across resize and scroll. `regionToPixels` and `layoutRegions` are unit-tested from normalized coordinates.
- The popup has a **Debug overlay** checkbox, stored as `local:debugOverlay` (default off). When it is on, every region gets an outline and its id. The open tab updates without a reload.
- Disabled still draws nothing: no overlay host, no `getRegions` message, no extra DOM edits.
- Playwright covers alignment on the single-image fixture, resize and scroll, later pages after **Show all**, the debug label, and Disabled. Image requests are fulfilled with a generated SVG. Nothing calls live Pixiv.

## Prerequisites

- Node 24 and pnpm 12. From the repo root: `pnpm install`.
- Current Chrome or Chromium, and Firefox.
- Production builds: `pnpm build` (`.output/chrome-mv3`) and `pnpm build:firefox` (`.output/firefox-mv2`).
- First Playwright run: `pnpm exec playwright install chromium`.
- A Pixiv account is not required. Public artwork pages are enough.
- If `pnpm dev` or `pnpm dev:firefox` cannot find the browser, add an untracked `web-ext.config.ts` with `binaries.chrome` and `binaries.firefox` pointing at the local executables. Do not commit that file.

## Validate in Chrome

1. `pnpm install`, then `pnpm build`.
2. Open `chrome://extensions`, enable Developer mode, and choose **Load unpacked**.
3. Select `.output/chrome-mv3`.
4. Open the popup. **Disabled** should be selected, and **Debug overlay** should be unchecked.
5. Choose **Study**. Leave **Debug overlay** off.
6. Open `https://www.pixiv.net/en/artworks/127177883`. The page should look unchanged. In DevTools, `<html>` should still have the step 03 markers, and the document should contain `<pixiv-lingo-overlay>`. Inside its shadow root there should be elements with `data-region-id="127177883-r1"` (and `127177883-r2` after the second page is visible). Those boxes use placeholder coordinates, so they will not sit on the real lettering.
7. Open the popup, check **Debug overlay**, and return to the artwork tab without reloading. Each region should show a red outline and its id.
8. Resize the window and scroll. The outlines should stay stuck to the same fractions of each image.
9. Open a multi-page artwork that shows one image and a **Show all** control. Before **Show all**, only regions whose `pageIndex` is 0 should exist. After **Show all**, regions for the later pages should appear.
10. From the artwork, navigate in-app to a non-artwork Pixiv page. `<pixiv-lingo-overlay>` should disappear. Back should restore it.
11. Switch the popup to **Disabled**. The overlay host and the step 03 markers should disappear. Reload the artwork: there should still be no overlay.
12. Optional: `pnpm e2e`. The command rebuilds Chrome and runs the fixture checks. It does not open live Pixiv.

## Validate in Firefox

1. `pnpm build:firefox`.
2. Open `about:debugging#/runtime/this-firefox`.
3. Choose **Load Temporary Add-on** and select `.output/firefox-mv2/manifest.json`.
4. Repeat the Chrome checks: invisible regions with debug off, outlines and ids with debug on, alignment after resize and scroll, **Show all**, leaving an artwork, and Disabled removing the overlay.
5. Firefox may warn that the add-on has no extension id, and the production build logs a data-collection warning. Temporary loading should still succeed.

## Pixiv URLs

Any public pages of these shapes are enough. Ids change, so pick current ones from the home feed if a saved id is gone.

- Single image: `https://www.pixiv.net/en/artworks/<id>` where the page shows one image.
- Multi-page: `https://www.pixiv.net/en/artworks/<id>` where the first view shows one image and a control to reveal the rest.
- Mock post with placeholder boxes: `https://www.pixiv.net/en/artworks/127177883`. Turn on **Debug overlay** to see `127177883-r1` and `127177883-r2`.
- Same artwork without a language prefix: `https://www.pixiv.net/artworks/<id>`.
- Not an artwork: `https://www.pixiv.net/en/` and `https://www.pixiv.net/en/users/<id>`.

## Expected results

- Translation or Study on an artwork mounts `<pixiv-lingo-overlay>` and draws one box per collected region.
- With debug off, the artwork looks unchanged and Pixiv controls still receive clicks.
- With debug on, every region is outlined and labeled with its id. Changing the checkbox updates the open tab.
- Resize and scroll keep each box on the same normalized rectangle of its image.
- **Show all** adds regions for newly collected pages.
- Leaving an artwork removes the overlay. Disabled never mounts it.
- `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`, `pnpm build:firefox`, and `pnpm e2e` exit 0.

## Known limitations

- Hover text, click panels, language fallback, and rating are step 06. Regions ignore the pointer until then.
- Study mode uses the same overlay. The minigame is step 07.
- Fixture boxes for `127177883` are placeholders and will not line up with the real artwork. Automated tests use the saved `111` and `333` fixtures, not live Pixiv.
- The detector still polls `location.href` about every 250 ms, so a SPA navigation can take that long to remount the overlay.
- Playwright covers Chromium only. Firefox is checked by hand.
