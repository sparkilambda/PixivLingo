# Step 02: Settings and modes

- Branch: `step/02-settings-modes`
- Status: Ready for review

## What changed

- The popup has Translation, Study, and Disabled radios, plus a preferred-language select for English, Spanish, and Portuguese.
- Mode and language persist in WXT `local` storage (`local:mode`, `local:preferredLanguage`). Defaults are Disabled and English. See [ADR 0002](../adr/0002-settings-storage.md) (Proposed).
- The manifest requests the `storage` permission and injects a content script on `https://www.pixiv.net/*`.
- On a Pixiv page, Translation and Study set `data-pixiv-lingo-mode` on `<html>`. Disabled leaves the page alone, or removes that marker if it was already there. Changing the mode in the popup updates an open tab without a reload.
- Unit tests cover the storage keys, defaults, and invalid stored values. Playwright routes `https://www.pixiv.net/**` to a saved blank fixture and checks live mode switching. It does not call live Pixiv.

## Prerequisites

- Node 24 and pnpm 12. From the repo root: `pnpm install`.
- Current Chrome or Chromium, and Firefox.
- Production builds: `pnpm build` (`.output/chrome-mv3`) and `pnpm build:firefox` (`.output/firefox-mv2`).
- First Playwright run: `pnpm exec playwright install chromium`.
- A Pixiv account is not required. Any `https://www.pixiv.net/` page is enough to see the marker.
- If `pnpm dev` or `pnpm dev:firefox` cannot find the browser, add an untracked `web-ext.config.ts` with `binaries.chrome` and `binaries.firefox` pointing at the local executables. Do not commit that file.

## Validate in Chrome

1. `pnpm install`, then `pnpm build`.
2. Open `chrome://extensions`, enable Developer mode, and choose **Load unpacked**.
3. Select `.output/chrome-mv3`. Confirm the extension lists the `storage` permission.
4. Click the PixivLingo toolbar icon. The popup should show **Disabled** selected and **English** as the language.
5. Choose **Study** and **Español**, close the popup, and open it again. The same choices should still be selected.
6. Open `https://www.pixiv.net/`. In DevTools, inspect the `<html>` element. With Study selected it should have `data-pixiv-lingo-mode="study"`. The console may show `PixivLingo mode: study`.
7. Leave that tab open, open the popup, and switch to **Translation**. The same `<html>` element should now read `data-pixiv-lingo-mode="translation"` without reloading the tab.
8. Switch the popup to **Disabled**. The `data-pixiv-lingo-mode` attribute should disappear. The page should otherwise look unchanged.
9. Reload the Pixiv tab while Disabled is selected. `<html>` should still have no `data-pixiv-lingo-mode` attribute.
10. Optional: `pnpm e2e`. The command rebuilds Chrome, opens the popup, and checks the marker on a routed Pixiv fixture.

## Validate in Firefox

1. `pnpm build:firefox`.
2. Open `about:debugging#/runtime/this-firefox`.
3. Choose **Load Temporary Add-on** and select `.output/firefox-mv2/manifest.json`.
4. Repeat the Chrome checks: defaults, persistence after reopening the popup, the marker on an open Pixiv tab, live switching, and Disabled removing the marker.
5. Firefox may warn that the add-on has no extension id, and the production build logs a data-collection warning. Temporary loading should still succeed. Those store fields belong to step 13.

## Pixiv URLs

- `https://www.pixiv.net/` — home page. The content script runs here. Step 03 will ignore non-artwork pages for overlay work.
- `https://www.pixiv.net/en/artworks/1` — any artwork URL is fine for the marker. A missing or private id still loads the Pixiv shell, which is enough for this step.
- A page that is not on `www.pixiv.net`, such as `https://www.google.com/`, should have no content script and no marker.

## Expected results

- Reloading the popup shows the last mode and language.
- Defaults on a fresh profile are Disabled and English.
- Disabled does not add `data-pixiv-lingo-mode` and does not fetch translations.
- Study and Translation update the marker on the open Pixiv tab without a browser restart.
- `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`, `pnpm build:firefox`, and `pnpm e2e` exit 0.
- The production manifests contain `storage` and a content script matched to `https://www.pixiv.net/*`.

## Known limitations

- Artwork detection, image tracking, and SPA navigation handling are step 03. The marker currently appears on every `www.pixiv.net` page.
- There is no overlay yet. The marker and the debug log are the only on-page signal.
- Preferred language is stored, but nothing reads it for translations until step 06.
- Only English, Spanish, and Portuguese are listed. More languages can be added to `LANGUAGES` later.
- Playwright covers Chromium only. Firefox is checked by hand.
- ADR 0002 stays **Proposed** until you accept it in review.
