# Step 33: Browse page

- Branch: `step/33-browse-page`
- Status: Ready for review

## What changed

- A new unlisted page, `browse.html`, opens from the popup **Browse** button. It has four tabs: **Translated**, **Requested**, **Recent translations**, and **Untranslated regions**. Lists are paginated on the Worker, 20 entries per page, with **Load more**.
- **Translated** searches title and artist name and filters by language, including **Any**. **Requested** requires a language and lists artworks with open requests, most requests first. Each requested entry shows the count and whether that language already has translations. **Recent translations** and **Untranslated regions** can filter by language or **Any**.
- Each entry shows a thumbnail, the title (or `Artwork {id}` when metadata is missing), the artist name, an R-18 label when it applies, and a link to the artwork. The thumbnail opens the artwork. The artist name opens the artist page when the artist id was saved. Thumbnails are resolved at view time from Pixiv's pages list with cookies omitted, using the existing Referer rule. The Worker stores no image URL and no image bytes. See the Browse addendum in [ADR 0014](../adr/0014-moderation-image-preview.md).
- R-18 artworks never load a thumbnail. The entry still shows the R-18 label and a placeholder.
- When a signed-in user adds a region or requests a translation, the content script reads the title, artist name, artist id, and R-18 status from the artwork DOM and sends them with that write. It skips the signed-in user's own `/users/` link in the Pixiv header. It makes no extra Pixiv requests. Migration `0012_posts.sql` adds the `posts` table. Migration `0013_post_artist_id.sql` adds `artist_id`. Posts created before this step show their id until someone opens them again.
- [PRIVACY.md](../PRIVACY.md) and [STORE.md](../STORE.md) mention the saved post metadata and the Browse-page requests to Pixiv.

## Prerequisites

- Node 24 and pnpm 12. From the repo root: `pnpm install`.
- Current Chrome or Chromium, and Firefox.
- Copy `.env.example` to `.env`. Set `WXT_USE_MOCK=false` and `WXT_API_BASE_URL=http://localhost:8787` for the remote Browse checks.
- Local D1: `pnpm api:migrate:local` and `pnpm api:seed:local`. This step adds migrations `0012` and `0013`. Run `pnpm api:migrate:local` again so D1 gains `posts`, `artist_id`, and the new list indexes. Then `pnpm api:dev`.
- One local account for the signed-in checks that save post metadata.
- Production builds: `pnpm build` (`.output/chrome-mv3`) and `pnpm build:firefox` (`.output/firefox-mv2`).
- Mock review: `pnpm build:mock` (`.output/chrome-mv3-mock`) or `pnpm dev:mock`.

## Validate in Chrome

1. `pnpm build`. Open `chrome://extensions`, enable Developer mode, and choose **Load unpacked**. Select `.output/chrome-mv3`.
2. Open the popup. **Browse** should appear for every user and every mode. Click it. A tab should open `browse.html` with the heading **Browse**.
3. Leave the language list as English, or put English first. On **Translated**, the language select and search should sit in a raised bar with visible field borders. The language select should default to English. Seeded fixture posts with translations should appear, with title, artist, and a thumbnail when Pixiv's pages list loads. Clicking the thumbnail or the title should open the artwork. Clicking a seeded artist name should open that artist page. A post with no saved metadata should show `Artwork {id}`.
4. Search for a seeded title. Only matching posts should remain. Clear the search, choose **Any**, then another language. The list should follow the language filter.
5. Open **Requested**. The language select should have no **Any** option. After a fresh seed the list may be empty. Sign in, request English on `https://www.pixiv.net/en/artworks/127177883`, then reopen **Requested**. That artwork should appear with the count, the live artist name rather than your Pixiv account name, and, if English translations already exist, **has translations**. If an earlier request saved the wrong artist name, request or add a region on that artwork again.
6. Open **Recent translations**. Newest translations should appear with the translation text and the original. Open **Untranslated regions**. Regions with no translation in the selected language should appear, oldest first, with the original text. With Spanish selected, `おはよう、今日はいい天気ですね` from the seeded fixture should appear.
7. On **Translated** with English, the seeded list has more than 20 posts. **Load more** should sit below the last post with a clear gap, and the page should not shift sideways when the button appears. **Load more** should append the next page, including later **Fixture browse** titles.
8. An R-18 entry should show the **R-18** label and a placeholder thumbnail. The seeded **Fixture placeholder** post is R-18. There is no control to reveal that thumbnail.
9. Sign in from the popup. Open `https://www.pixiv.net/en/artworks/127177883`, add a region or request a translation, then reopen Browse. That artwork should show the live title and artist name.
10. Switch the popup to **Disabled**. **Browse** should still open. The artwork overlay should stay absent.
11. Optional mock check: `pnpm build:mock`, load `.output/chrome-mv3-mock`, and open `browse.html`. **Fixture morning** should appear on **Translated**. **Requested** with English should show **3 requests**. **Untranslated regions** with Spanish should show `おはよう、今日はいい天気ですね`. **Fixture placeholder** should be labeled R-18. **Load more** should show **Fixture browse 1**. `pnpm e2e` covers that mock flow with stubbed Pixiv routes.

## Validate in Firefox

1. `pnpm build:firefox`.
2. Open `about:debugging#/runtime/this-firefox`.
3. Choose **Load Temporary Add-on** and select `.output/firefox-mv2/manifest.json`.
4. Repeat the Chrome checks: open Browse from the popup, switch tabs, filter and search, confirm R-18 thumbnails stay hidden, and confirm a new region or request saves the artwork title and artist.
5. Firefox may warn that the add-on has no extension id, and the production build logs a data-collection warning. Temporary loading should still succeed.

## Pixiv URLs

- Live validation artwork: `https://www.pixiv.net/en/artworks/127177883`.
- Multi-page: any public multi-page artwork, after **Show all**. Untranslated cards use that region's page for the thumbnail.
- A page that is not an artwork: `https://www.pixiv.net/en/`. Browse still opens from the popup.

## Expected results

- Anyone using the extension can open Browse and read the four lists. Writes that save post metadata still need a signed-in account.
- Entries show title, artist, R-18 when it applies, an artwork link, and a view-time thumbnail. The Worker stores no image URL and no image bytes.
- R-18 thumbnails never load.
- Disabled mode does not hide the Browse page. The artwork overlay stays absent.

## Known limitations

- Posts saved before this step show `Artwork {id}` until a later region or request on that artwork.
- A login-only artwork may fail to load a thumbnail if Pixiv requires a signed-in Pixiv session. The placeholder and the artwork link remain.
- Rows saved before the artist-id fix keep the old artist name until a later region or request on that artwork.
- Translated-tag marks on Pixiv listing pages are step 34.
- Notifications about requested artworks are a follow-up.
