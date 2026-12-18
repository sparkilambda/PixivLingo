# Step 01: Extension scaffold

- Branch: `step/01-extension-scaffold`
- Status: Ready for review

## What changed

- WXT project with React, TypeScript, and a popup that shows **PixivLingo** and one line of placeholder text.
- Tailwind CSS on the popup. See [ADR 0001](../adr/0001-extension-toolchain.md) (Proposed).
- A background script stub. No content script, no permissions, and no host access.
- ESLint, Prettier, Vitest, and a Playwright smoke test that opens the built Chrome popup.
- GitHub Actions workflow `.github/workflows/ci.yml` runs lint, typecheck, unit tests, both production builds, and the Chromium smoke test. It does not call Pixiv.
- `pnpm build` writes `.output/chrome-mv3`. `pnpm build:firefox` writes `.output/firefox-mv2`.

## Prerequisites

- Node 24 and pnpm 12. From the repo root: `pnpm install`.
- Current Chrome or Chromium, and Firefox. This machine has Firefox 155. Chrome is whatever stable build you normally use.
- Production builds: `pnpm build` (`.output/chrome-mv3`) and `pnpm build:firefox` (`.output/firefox-mv2`).
- First Playwright run: `pnpm exec playwright install chromium`.
- No Pixiv account and no fixtures.
- If `pnpm dev` or `pnpm dev:firefox` cannot find the browser, add an untracked `web-ext.config.ts` with `binaries.chrome` and `binaries.firefox` pointing at the local executables. Do not commit that file.

## Validate in Chrome

1. `pnpm install`, then `pnpm build`.
2. Open `chrome://extensions`, enable Developer mode, and choose **Load unpacked**.
3. Select `.output/chrome-mv3`.
4. Click the PixivLingo toolbar icon.
5. Confirm the popup shows the heading **PixivLingo** and the line **Translations on Pixiv artwork.**
6. Optional: `pnpm dev`, then open the same popup from the browser WXT launches. The same heading should appear.
7. Optional: `pnpm e2e`. The command rebuilds Chrome and checks the popup heading.

## Validate in Firefox

1. `pnpm build:firefox`.
2. Open `about:debugging#/runtime/this-firefox`.
3. Choose **Load Temporary Add-on** and select `.output/firefox-mv2/manifest.json`.
4. Click the PixivLingo toolbar icon.
5. Confirm the same heading and placeholder line as in Chrome.
6. Optional: `pnpm dev:firefox` and open the popup from the Firefox window WXT launches.
7. Firefox may warn that the add-on has no extension id, and the production build logs a data-collection warning. Temporary loading should still succeed. Those store fields belong to step 13.

## Pixiv URLs

Not applicable. This step does not touch Pixiv. The production manifest requests no host permissions.

## Expected results

- The popup renders in Chrome and Firefox.
- `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`, `pnpm build:firefox`, and `pnpm e2e` exit 0.
- The production manifests contain the name, description, version, popup, and background script only.
- Disabled mode is not implemented yet. There is no mode switch, and the extension does not run on any page.

## Known limitations

- Mode, preferred language, and storage are step 02.
- The content script and Pixiv page detection are steps 02 and 03.
- Playwright covers Chromium only. Firefox is checked by hand.
- No icons, store listing, Firefox extension id, or data-collection permission. Those are step 13.
- ADR 0001 stays **Proposed** until you accept it in review.
