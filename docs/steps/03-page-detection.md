# Step 03: Pixiv page detection

- Branch: `step/03-page-detection`
- Status: Ready for review

## What changed

- In Translation or Study, the content script recognizes `https://www.pixiv.net/artworks/:id` (with or without a language prefix) on load and after in-app navigation. Leaving an artwork clears the current id.
- It collects the artwork's own `i.pximg.net` master and original images, including pages added by **Show all**. Thumbnails, crops, and avatars are ignored.
- Image boxes are measured in viewport pixels and remeasured on resize, scroll, element resize, and image load. The geometry helper is unit-tested without a network.
- Until the overlay exists, `<html>` gets `data-pixiv-lingo-illust` and `data-pixiv-lingo-pages`. Disabled starts none of this and removes those markers.
- Playwright covers hand-written single-image and multi-page fixtures. Image requests are fulfilled with a generated SVG, so no artwork bytes are in git and nothing calls live Pixiv.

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
4. Open the popup and choose **Study**.
5. Open a single-image artwork. In DevTools, inspect `<html>`. It should have `data-pixiv-lingo-mode="study"`, `data-pixiv-lingo-illust` equal to the id in the URL, and `data-pixiv-lingo-pages="1"`. Related-work thumbnails should not increase the page count. The console may show `PixivLingo artwork: <id> (1 pages)`.
6. Open a multi-page artwork that shows one image and a **Show all** (or equivalent) control. The page count should start at `1`, then rise to the full page count after the extra images appear.
7. From an artwork, use Pixiv's own navigation to open the artist's profile or another non-artwork page without a full reload. `data-pixiv-lingo-illust` and `data-pixiv-lingo-pages` should disappear. The mode marker can stay.
8. Press the browser Back button. The artwork id and page count should return.
9. Open another artwork from the first artwork, still without a full reload. The illust marker should switch to the new id.
10. Switch the popup to **Disabled**. All three markers should disappear. Reload the artwork: `<html>` should still have none of them.
11. Optional: `pnpm e2e`. The command rebuilds Chrome and runs the fixture checks. It does not open live Pixiv.

## Validate in Firefox

1. `pnpm build:firefox`.
2. Open `about:debugging#/runtime/this-firefox`.
3. Choose **Load Temporary Add-on** and select `.output/firefox-mv2/manifest.json`.
4. Repeat the Chrome checks: single-image markers, **Show all** page count, leaving an artwork, Back, switching artworks, and Disabled removing the markers.
5. Firefox may warn that the add-on has no extension id, and the production build logs a data-collection warning. Temporary loading should still succeed.

## Pixiv URLs

Any public pages of these shapes are enough. Ids change, so pick current ones from the home feed if a saved id is gone.

- Single image: `https://www.pixiv.net/en/artworks/<id>` where the page shows one image.
- Multi-page: `https://www.pixiv.net/en/artworks/<id>` where the first view shows one image and a control to reveal the rest.
- Same artwork without a language prefix: `https://www.pixiv.net/artworks/<id>`.
- Not an artwork: `https://www.pixiv.net/en/` and `https://www.pixiv.net/en/users/<id>`.

## Expected results

- Study or Translation on an artwork sets the mode marker, the illust id, and the collected page count.
- In-app navigation onto an artwork sets those markers. Leaving the artwork clears the id and page count.
- **Show all** increases `data-pixiv-lingo-pages` to the number of artwork images, not counting thumbnails.
- Disabled adds no markers, starts no detector, and removes markers that were already there.
- `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`, `pnpm build:firefox`, and `pnpm e2e` exit 0.

## Known limitations

- There is no overlay yet. The markers and the debug log are the only on-page signal. Painting regions onto the tracked boxes is step 05.
- The detector polls `location.href` about every 250 ms because a content script cannot hook Pixiv's `history.pushState`. A navigation can take that long to show up.
- Ugoira and novel pages are not treated as artworks.
- Image URL shapes are matched against current Pixiv CDN paths. If Pixiv changes those paths, `src/content/pixiv.ts` is the module to update.
- Playwright covers Chromium only. Firefox is checked by hand.
- No translations are fetched. That starts with the mock provider in step 04.
