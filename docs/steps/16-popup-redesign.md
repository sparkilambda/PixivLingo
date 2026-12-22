# Step 16: Popup redesign

- Branch: `step/16-popup-redesign`
- Status: Ready for review

## What changed

- The popup has a header and three sections: **Mode**, **Languages**, and **Account**. Mode is a segmented radio group. The **Debug overlay** checkbox is gone.
- Languages is an ordered list. Search adds a language from the shared catalogue. Each row can be reordered by drag, and can be removed. A dragged row shifts slightly right and moves vertically within the list. At least one language stays. The default is English.
- `src/lib/languages.ts` is the catalogue for the popup, storage, the submit picker, language tags, and Worker validation. Names come from `Intl.DisplayNames` and start with a capital letter. Japanese is not in the list.
- In Translation and Study, every region draws a visible outline that gets stronger on hover or keyboard focus. Region ids are not shown. Disabled still draws nothing.
- The popup and the overlay share [docs/STYLEGUIDE.md](../STYLEGUIDE.md). Light and dark tokens follow `prefers-color-scheme`.

## Prerequisites

- Node 24 and pnpm 12. From the repo root: `pnpm install`.
- Current Chrome or Chromium, and Firefox.
- Copy `.env.example` to `.env` so `WXT_API_BASE_URL` is `http://localhost:8787`. Production builds need that file.
- Remote review: run `pnpm api:migrate:local`, `pnpm api:seed:local`, and `pnpm api:dev`. Leave the Worker running.
- Fixture review without the Worker: `pnpm build:mock` or `pnpm build:mock:firefox`.
- Production builds: `pnpm build` (`.output/chrome-mv3`) and `pnpm build:firefox` (`.output/firefox-mv2`).
- A Pixiv account is not required. Public artwork pages are enough.
- To check both color schemes, switch the OS or browser appearance between light and dark, then reopen the popup and an artwork.

## Validate in Chrome

1. Run `pnpm build`. Open `chrome://extensions`, enable Developer mode, and choose **Load unpacked**. Select `.output/chrome-mv3`.
2. Open the popup. Confirm the header **PixivLingo** and the sections **Mode**, **Languages**, and **Account**. There is no **Debug overlay** checkbox.
3. Switch Mode among Translation, Study, and Disabled. Reload the popup and confirm the last mode is still selected.
4. In Languages, confirm English is listed and **Remove** is disabled while it is the only language. There are no **Up** or **Down** buttons. Search for `French` or `fr`, add it, then search for `port` and add Portuguese. Names such as **Français** and **Português** start with a capital letter. Drag a row by its two-bar handle: the pill should shift slightly right and move up or down inside the list. Moving the pointer quickly should keep the drag until you release. Remove one language. Reload the popup and confirm the order stuck. Long names should stay inside the popup without a horizontal scrollbar.
5. Switch the browser or OS between light and dark. Reopen the popup. Surfaces, text, and the accent should follow the scheme. Tab through Mode, the language list, search, and Account. Each focused control should show a ring.
6. Start `pnpm api:dev` if needed. Set Translation and open `https://www.pixiv.net/en/artworks/127177883`. Every region should show a visible outline and no id, even before hover. Hover or Tab to a region: the outline should get stronger and a light fill should appear. Hover still shows the translation. Click or press Enter to open the panel. The tooltip and panel should match the popup colors in both schemes.
7. Open **Add translation**. The language picker should list your preferred languages first, then the rest of the catalogue.
8. Switch to Study. Regions stay outlined. Hover does not reveal a translation. Click still opens the word-order game.
9. Switch to **Disabled**. The overlay should disappear.
10. Optional fixture review: `pnpm build:mock`, load `.output/chrome-mv3-mock`, and open artwork `111` from the saved fixtures through Playwright, or use the mock unpacked build on a fixture page if you serve one locally. Automated tests use those fixtures and do not call live Pixiv.

## Validate in Firefox

1. Run `pnpm build:firefox`.
2. Open `about:debugging#/runtime/this-firefox`.
3. Choose **Load Temporary Add-on** and select `.output/firefox-mv2/manifest.json`.
4. Repeat the Chrome checks: three popup sections, language search and reorder, both color schemes, visible region outlines, and Disabled drawing nothing.
5. Optional fixture review: `pnpm build:mock:firefox` and load `.output/firefox-mv2-mock/manifest.json`.
6. Firefox may warn that the add-on has no extension id, and the production build logs a data-collection warning. Temporary loading should still succeed.

## Pixiv URLs

- Remote review against local D1, after seeding: `https://www.pixiv.net/en/artworks/127177883`.
- Same artwork without a language prefix: `https://www.pixiv.net/artworks/127177883`.
- Not an artwork: `https://www.pixiv.net/en/`. The overlay should not appear.
- Fixture review with a mock build: `111` and `333` are unit and Playwright ids. They are not live Pixiv pages. Playwright still uses the saved `111` and `333` fixtures.

## Expected results

- The popup is easier to scan: Mode, Languages, and Account, with a searchable ordered language list.
- Reloading the popup keeps the last mode and language order. At least one language stays. The default is English.
- Translation and Study show visible region outlines with no ids. Hover or focus strengthens the outline. Disabled draws nothing.
- The popup, tooltip, panels, **Add region** button, and drawing preview share the style guide in both light and dark.
- The submit picker and the Worker accept catalogue languages such as French, and reject codes outside the catalogue.
- `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`, `pnpm build:firefox`, `pnpm check:bundle`, and `pnpm e2e` exit 0. The two production builds need `WXT_API_BASE_URL`.

## Known limitations

- Candidate cards, pagination, and errors inside the card that caused them are step 17.
- There is no in-popup theme override. Appearance follows `prefers-color-scheme`.
- Study distractor word lists are still only `en`, `es`, and `pt`. Other catalogue languages still play, with no extra distractors.
- Fixture boxes for `127177883` are placeholders and will not line up with the real artwork. After seeding, local D1 serves those same placeholder regions.
