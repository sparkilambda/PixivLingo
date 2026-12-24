# Step 26: Preload hover translations

- Branch: `step/26-preload-translations`
- Status: Ready for review

## What changed

- Opening an artwork still loads regions in one request. That request now also returns `previews`: the top translation in each of the user's languages, for every region.
- In Translation, hover shows the tooltip from those previews. The content script does not fetch that region's translations until the user clicks.
- Click still loads the full candidate list, including other languages, authors, and votes.
- Changing the language list reloads regions so the previews match the new order.
- If a region has no `previews` (an older Worker), hover still fetches translations as before.
- Study still loads translations on click. Hover still shows nothing.
- `GET /v1/illusts/:id/regions` without `languages` is unchanged, so older builds keep working.

## Prerequisites

- Node 24 and pnpm 12. From the repo root: `pnpm install`.
- Current Chrome or Chromium, and Firefox.
- Copy `.env.example` to `.env`. Set `WXT_API_BASE_URL=http://localhost:8787` for the remote checks. Staging does not have this Worker change until it is deployed from this branch.
- Local D1: `pnpm api:migrate:local` and `pnpm api:seed:local`, then `pnpm api:dev`. Leave that process running. Seed includes artwork `127177883` with placeholder translations.
- Production builds: `pnpm build` (`.output/chrome-mv3`) and `pnpm build:firefox` (`.output/firefox-mv2`). Rebuild after changing `.env`.

## Validate in Chrome

1. `pnpm build` and load `.output/chrome-mv3` unpacked.
2. Open the popup, set **Translation**, and leave English as the first language.
3. Open `https://www.pixiv.net/en/artworks/127177883`. Open DevTools, Network, and filter for the Worker host.
4. Reload the artwork. Confirm one `GET .../regions?languages=en` (or the languages you chose). Hover each placeholder region. The tooltip should appear immediately, and Network should not show a `.../translations` request for that hover.
5. Click a region. Confirm one `GET .../regions/<regionId>/translations`. The panel should list the other translations. Close the panel and hover again: still no extra translations request.
6. In the popup, put Português first. Reload is not required. Hover the page-2 region: the tooltip should show the Portuguese placeholder. Network should show another regions request with the new `languages` list.
7. Switch to **Study**. Hover should show no tooltip. Click should still open the word-order game.
8. Switch to **Disabled**. The overlay should disappear.
9. Optional mock check: `pnpm build:mock`, load `.output/chrome-mv3-mock`, and repeat the hover checks on the same artwork. `pnpm e2e` still covers hover on the fixture pages.

## Validate in Firefox

1. Keep the local API running. `pnpm build:firefox`.
2. Open `about:debugging#/runtime/this-firefox`.
3. Choose **Load Temporary Add-on** and select `.output/firefox-mv2/manifest.json`.
4. Repeat the Chrome checks: one regions request with `languages`, hover without a translations request, click still loads the full list, a language change reloads regions, Study hover stays empty, and Disabled draws nothing.
5. Firefox may warn that the add-on has no extension id, and the production build logs a data-collection warning. Temporary loading should still succeed.

## Pixiv URLs

- Live validation artwork: `https://www.pixiv.net/en/artworks/127177883`.
- Multi-page: any public multi-page artwork, after **Show all**.
- A page that is not an artwork: `https://www.pixiv.net/en/`.

## Expected results

- Hover in Translation shows the preferred-language translation without a per-region translations request.
- Click still opens the full panel and fetches that region's translations once.
- A language-list change refreshes the hover text.
- Disabled mode draws nothing and sends no Worker reads.

## Known limitations

- Click still fetches every candidate for that region. Hover does not preload other languages, authors, or votes.
- Staging and production Workers need a deploy of this branch before remote hover uses previews. Until then, hover falls back to the old per-region fetch.
- The landing page is now step 27.
