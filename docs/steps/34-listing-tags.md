# Step 34: Translated tag on Pixiv listings

- Branch: `step/34-listing-tags`
- Status: Ready for review

## What changed

- On Pixiv pages that show artwork thumbnails, Translation and Study mark each thumbnail that has a translation in at least one of the user's languages. Each matching language is its own pill at the bottom left, in priority order, for example `EN` and `ES`. The group label is `Translated: English, Spanish`.
- The content script finds artwork links that wrap an `i.pximg.net` thumbnail, skips title-only links and the artwork currently open, and batches ids found within about 150 ms. More than 60 ids are split into chunks of 60. Results, including "no translations", stay cached for five minutes. Changing the language list re-renders from that cache.
- `GET /v1/illusts/translated?ids=` returns the requested artworks that have a non-deleted translation, with their languages. The response is cached for 60 seconds. `TranslationProvider`, Mock, Remote, and the content-script messages gained `getTranslatedIllusts`.
- Disabled mode draws no tags and sends no listing request. No new permission is needed.
- [PRIVACY.md](../PRIVACY.md) and [STORE.md](../STORE.md) mention the thumbnail artwork ids sent to the API.

## Prerequisites

- Node 24 and pnpm 12. From the repo root: `pnpm install`.
- Current Chrome or Chromium, and Firefox.
- Copy `.env.example` to `.env`. Set `WXT_USE_MOCK=false` and `WXT_API_BASE_URL=http://localhost:8787` for the remote listing checks.
- Local D1: `pnpm api:migrate:local` and `pnpm api:seed:local`. This step adds no migration. Then `pnpm api:dev`.
- Production builds: `pnpm build` (`.output/chrome-mv3`) and `pnpm build:firefox` (`.output/firefox-mv2`).
- Mock review: `pnpm build:mock` (`.output/chrome-mv3-mock`) or `pnpm dev:mock`. The mock listing tags use fixture ids `111`, `333`, and `1000`.

## Validate in Chrome

1. `pnpm build`. Open `chrome://extensions`, enable Developer mode, and choose **Load unpacked**. Select `.output/chrome-mv3`.
2. Leave the mode on **Translation** and the language list as English, or put English first.
3. Open a Pixiv search, ranking, user works, or home feed that includes an artwork you know has an English translation. After a short pause, that thumbnail should show an `EN` pill at the bottom left. An artwork with no translation in your languages should have no pill.
4. Add Spanish and Portuguese, in that order after English. Reload the listing. A work translated into several of those languages should show one pill per language, in your priority order. A work translated only into a language you did not pick should stay unmarked.
5. Scroll a listing that loads more cards. Newly revealed translated thumbnails should gain pills without a full reload.
6. Open an artwork that has related works. Related thumbnails with translations in your languages should show the same pills. The artwork you are viewing should not get a listing pill on its main image.
7. Switch the popup to **Study**. Listing pills should still appear. Switch to **Disabled**. Every listing pill should disappear.
8. Optional mock check: `pnpm build:mock`, load `.output/chrome-mv3-mock`, and open a saved listing only through `pnpm e2e`. Live Pixiv pages in a mock build still ask the mock provider, so only fixture ids are tagged.

## Validate in Firefox

1. `pnpm build:firefox`.
2. Open `about:debugging#/runtime/this-firefox`.
3. Choose **Load Temporary Add-on** and select `.output/firefox-mv2/manifest.json`.
4. Repeat the Chrome checks: listing pills, language order, infinite scroll, related works, Study, and Disabled.
5. Firefox may warn that the add-on has no extension id, and the production build logs a data-collection warning. Temporary loading should still succeed.

## Pixiv URLs

- Search: `https://www.pixiv.net/en/tags/オリジナル/artworks`
- Ranking: `https://www.pixiv.net/ranking.php`
- User works: any public `https://www.pixiv.net/en/users/{id}/artworks` page.
- Home feed: `https://www.pixiv.net/en/`
- Related works: `https://www.pixiv.net/en/artworks/127177883`
- A page that is not a listing or an artwork: `https://www.pixiv.net/en/` still shows listing cards on the home feed. A Pixiv settings page should show no pills.

Live tags appear only for artworks that already have translations on the Worker you built against. After a local seed, fixture-like ids from `pnpm api:seed:local` are the reliable remote check. On production data, open a work you have already translated, then find that work on a listing.

## Expected results

- A thumbnail is tagged only when at least one of the user's languages has a translation.
- Each matching language is a separate pill, in the user's priority order. The pills sit at the bottom left and do not cover Pixiv's R-18 badge. Each pill keeps the indigo fill, uses Pixiv's body font, draws the language code in `rgb(245, 245, 245)`, and uses the same 16px height and `0 6px` padding as Pixiv's R-18 badge.
- Study shows the same pills. Disabled removes them and does not request listing data.
- No new permission is requested.

## Known limitations

- Pixiv listing markup is a guess based on artwork links and `i.pximg.net` thumbnails. A layout that does not wrap the image in an artwork link is not tagged.
- Filtering a listing to translated works, and showing request counts on thumbnails, are follow-ups.
- A translation added after a listing was cached can take up to five minutes to appear on that listing.
