# Step 23: Extension icon

- Branch: `step/23-icon`
- Status: Ready for review

## What changed

- The extension has a PixivLingo icon: a white lowercase "p" whose bowl is a speech bubble, on an indigo rounded square. See the Icon section in [docs/STYLEGUIDE.md](../STYLEGUIDE.md).
- SVG sources live in `assets/`. Committed PNGs at 16, 32, 48, and 128 live in `public/icon/`. WXT copies those files into the Chrome and Firefox manifests.
- `pnpm icons` regenerates the PNGs from the SVG sources with the system `rsvg-convert` command. Normal builds do not run that script.
- The popup header shows the same icon next to the **PixivLingo** heading. The image is decorative, so the heading name stays **PixivLingo**.

## Prerequisites

- Node 24 and pnpm 12. From the repo root: `pnpm install`.
- Current Chrome or Chromium, and Firefox.
- Copy `.env.example` to `.env` and set `WXT_API_BASE_URL`. Production builds need that value. This step does not call the Worker.
- Production builds: `pnpm build` (`.output/chrome-mv3`) and `pnpm build:firefox` (`.output/firefox-mv2`).
- Regenerating icons is optional for review. `pnpm icons` needs `rsvg-convert` from librsvg.
- No Pixiv account is required. The icon is visible without opening an artwork.

## Validate in Chrome

1. `pnpm build`. Open `chrome://extensions`, enable Developer mode, and choose **Load unpacked**. Select `.output/chrome-mv3`.
2. On `chrome://extensions`, the PixivLingo card should show the indigo speech-bubble "p" icon.
3. Pin the extension if needed. The toolbar icon should be the same mark, readable at the small toolbar size.
4. Switch the browser or OS between a light toolbar and a dark toolbar. The icon should stay the indigo tile with the white "p".
5. Open the popup. The header should show the icon to the left of **PixivLingo**. Mode, Languages, and Account should still work as before.
6. Switch the popup to **Disabled**. The toolbar icon stays the same. This step does not dim it.
7. Optional: `pnpm test`. The icon test checks that each PNG's width and height match its file name.

## Validate in Firefox

1. `pnpm build:firefox`.
2. Open `about:debugging#/runtime/this-firefox`.
3. Choose **Load Temporary Add-on** and select `.output/firefox-mv2/manifest.json`.
4. Repeat the Chrome checks: the add-on list icon, the toolbar icon on a light and a dark toolbar, and the popup header icon.
5. Firefox may warn that the add-on has no extension id, and the production build logs a data-collection warning. Temporary loading should still succeed.

## Pixiv URLs

Not applicable. This step does not change page detection, the overlay, or Pixiv requests. The toolbar icon is visible on any page, including `https://www.pixiv.net/en/artworks/127177883`.

## Expected results

- Chrome and Firefox show the PixivLingo icon in the extensions list and in the toolbar.
- The popup header shows the same icon beside **PixivLingo**.
- The 16px toolbar icon remains a readable "p" on the indigo tile.
- Disabled mode still draws nothing on the page. The toolbar icon does not change with mode.
- `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`, `pnpm build:firefox`, and `pnpm check:bundle` exit 0.

## Known limitations

- There are no theme-specific icons, including Firefox `theme_icons`.
- The toolbar icon does not dim in Disabled mode.
- Development builds do not add a badge to the icon.
- Store screenshots belong to a later step.
- Regenerating the PNGs needs a local `rsvg-convert`. The committed PNGs are enough to build and load the extension.
