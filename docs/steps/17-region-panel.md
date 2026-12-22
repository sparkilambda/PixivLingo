# Step 17: Region panel polish

- Branch: `step/17-region-panel`
- Status: Ready for review

## What changed

- Each Translation candidate is a separated card with the language chip, the text, and the author. Vote buttons sit in a footer on the card.
- Votes are thumbs-up and thumbs-down icon buttons. Each button shows its count. A pressed vote uses the accent fill. The labels **Up** and **Down** are gone, and the author line no longer shows `+up −down`.
- When a region has more than 3 candidates, the panel paginates. The shown translation is first on page 1. Previous, Next, and "Page x of y" appear only when there is more than one page. Step 06 ordering is kept.
- Vote, delete, moderator, and sign-in errors appear inside the card that caused them. A region-delete error appears under the panel header.
- Study separates word tiles, the dashed answer zone, and the action buttons. Visible labels mark **Your sentence** and **Word bank**. **Check** is primary. **Clear** and **Show answer** are secondary. **Add translation** sits in a separated footer. Study still never reveals other translations.
- Language chips use `--pl-color-chip` and `--pl-color-chip-text` so the pill stays visible in the light theme. Popup language rows are unchanged.
- Overlay panel buttons use the shared `.pl-button` variants. [docs/STYLEGUIDE.md](../STYLEGUIDE.md) records the cards, pager, vote control, card messages, and Study tiles.
- The default mode is Translation. A fresh profile opens in Translation.

## Prerequisites

- Node 24 and pnpm 12. From the repo root: `pnpm install`.
- Current Chrome or Chromium, and Firefox.
- Copy `.env.example` to `.env` so `WXT_API_BASE_URL` is `http://localhost:8787`. Production builds need that file.
- Remote review: run `pnpm api:migrate:local`, `pnpm api:seed:local`, and `pnpm api:dev`. Leave the Worker running.
- Fixture review without the Worker: `pnpm build:mock` or `pnpm build:mock:firefox`.
- Production builds: `pnpm build` (`.output/chrome-mv3`) and `pnpm build:firefox` (`.output/firefox-mv2`).
- A Pixiv account is not required. Public artwork pages are enough.
- To check both color schemes, switch the OS or browser appearance between light and dark, then reopen an artwork.
- Pagination is easiest to see on mock artwork `333`, region `333-r1`, which has four translations. After seeding, `127177883` placeholder regions have two translations each, so add two more translations if you want to page on that artwork.

## Validate in Chrome

1. Run `pnpm build`. Open `chrome://extensions`, enable Developer mode, and choose **Load unpacked**. Select `.output/chrome-mv3`.
2. Open the popup. **Translation** should be selected on a fresh profile. Start `pnpm api:dev` if needed. Open `https://www.pixiv.net/en/artworks/127177883`. Click a region. Each translation should be its own card. The language chip should be easy to see in the light theme. The author line should not show `+up −down`.
3. On a card, confirm thumbs-up and thumbs-down buttons with counts beside the icons. Click thumbs-up. The button should fill with the accent color. Click it again to clear the vote. Signed out, a remote vote should show **Sign in from the popup to vote.** inside that card, not at the top of the panel.
4. If the region has more than 3 translations, confirm **Previous**, **Page x of y**, and **Next**. The shown translation should be first on page 1. **Previous** is disabled on page 1. **Next** is disabled on the last page.
5. Switch the browser or OS between light and dark. Reopen the panel. Cards, chips, vote buttons, and the pager should follow the scheme. Tab through Close, votes, and pager. Each focused control should show a ring.
6. Switch to Study. Click a region. **Your sentence** should be a dashed zone with **Tap words below to build the sentence**. **Word bank** tiles should look like raised word chips. **Check** should look primary. **Clear** should look secondary. Close should be a small ×. Other translations should stay hidden. **Add translation** should sit below a divider.
7. Switch to **Disabled**. The overlay should disappear.
8. Optional fixture review: `pnpm build:mock`, load `.output/chrome-mv3-mock`, and open artwork `333`. Click the first region. Page 1 should show three English translations. **Next** should show the Portuguese translation on page 2.

## Validate in Firefox

1. Run `pnpm build:firefox`.
2. Open `about:debugging#/runtime/this-firefox`.
3. Choose **Load Temporary Add-on** and select `.output/firefox-mv2/manifest.json`.
4. Repeat the Chrome checks: candidate cards, thumbs votes, card errors, pagination, both color schemes, Study hierarchy, and Disabled drawing nothing.
5. Optional fixture review: `pnpm build:mock:firefox` and load `.output/firefox-mv2-mock/manifest.json`.
6. Firefox may warn that the add-on has no extension id, and the production build logs a data-collection warning. Temporary loading should still succeed.

## Pixiv URLs

- Remote review against local D1, after seeding: `https://www.pixiv.net/en/artworks/127177883`.
- Same artwork without a language prefix: `https://www.pixiv.net/artworks/127177883`.
- Not an artwork: `https://www.pixiv.net/en/`. The overlay should not appear.
- Fixture review with a mock build: `111` and `333` are unit and Playwright ids. They are not live Pixiv pages. Playwright still uses the saved `111` and `333` fixtures. Region `333-r1` has four translations, so the pager appears.

## Expected results

- The Translation panel stays readable with many candidates: cards, 3 per page, shown translation first.
- Vote buttons read as votes, with counts next to the thumbs. Errors sit on the card or under the header.
- Study tiles, the answer zone, and the action buttons are easy to tell apart. Other translations stay hidden.
- Language chips stay visible in the light theme. The popup, tooltip, panels, and Study game share the style guide in both light and dark.
- A fresh profile starts in Translation. Disabled still draws nothing.
- `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`, `pnpm build:firefox`, `pnpm check:bundle`, and `pnpm e2e` exit 0. The two production builds need `WXT_API_BASE_URL`.

## Known limitations

- Region tags are step 18. Display names are step 19. Moderator timeout, ban, and lift stay on the Translation panel until step 20.
- Popup language rows are unchanged.
- There is no in-popup theme override. Appearance follows `prefers-color-scheme`.
- Study distractor word lists are still only `en`, `es`, and `pt`. Other catalogue languages still play, with no extra distractors.
- Fixture boxes for `127177883` are placeholders and will not line up with the real artwork. After seeding, local D1 serves those same placeholder regions.
