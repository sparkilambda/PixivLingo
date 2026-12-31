# Step 37: Rebranding

- Branch: `step/37-rebranding`
- Status: Ready for review

## What changed

- The product name is **Popyomi**. The slug is `popyomi`. Pixiv stays the name of the third-party site the extension runs on.
- The extension name is `Popyomi`. The beta name is `Popyomi BETA`. The description is unchanged: `Translations on Pixiv artwork, for learning Japanese.`
- Firefox gecko ids are `popyomi@sparkilambda` (release) and `popyomi-beta@sparkilambda` (beta). A new id is a new add-on. Testers reinstall.
- Overlay hosts, listing tags, DOM markers, overlay classes, and the fixture marker use the `popyomi-` prefix. Shared component classes and theme tokens use the `popyomi-` prefix in place of `pl-`.
- The package name is `popyomi`. Beta zips are `popyomi-<version>-chrome-beta.zip` and `popyomi-<version>-firefox-beta.zip`.
- Workers are `popyomi-api-dev`, `popyomi-api-staging`, and `popyomi-api`. D1 databases are `popyomi-local`, `popyomi-staging`, and `popyomi-production`. Staging and production databases were recreated empty. See the addenda in [ADR 0012](../adr/0012-test-distribution.md) and [ADR 0013](../adr/0013-deploy-environments.md).
- Current docs, store copy, and the privacy policy use Popyomi. Listing copy uses the unofficial pattern: own name, for Pixiv, not created or distributed by pixiv. Historical step guides keep the old name.
- There is no owned domain.

## Prerequisites

- Node 24 and pnpm 12. From the repo root: `pnpm install`.
- Current Chrome or Chromium, and Firefox 140 or later.
- Copy `.env.example` to `.env`. For local review, keep `WXT_API_BASE_URL=http://localhost:8787`.
- Local D1: `pnpm api:migrate:local` and `pnpm api:seed:local`. Then `pnpm api:dev`. Rebuild after changing `.env`.
- Production builds: `pnpm build` (`.output/chrome-mv3`) and `pnpm build:firefox` (`.output/firefox-mv2`).
- Beta builds: `pnpm build:beta` (`.output/chrome-mv3-beta`) and `pnpm build:beta:firefox` (`.output/firefox-mv2-beta`).
- Mock review: `pnpm build:mock` (`.output/chrome-mv3-mock`) or `pnpm dev:mock`.
- Staging D1 `popyomi-staging` (`12d559d8-0a81-4a0d-b5dc-33d24e599abc`) and production D1 `popyomi-production` (`861c35c8-f15d-4703-a7ca-91c6c6ace02c`) already exist. Those ids are in `worker/wrangler.toml`.
- A Pixiv account is not required for the name checks. Overlay checks need a live artwork page.

## Validate in Chrome

1. `pnpm build`. Open `chrome://extensions`, enable Developer mode, and choose **Load unpacked**. Select `.output/chrome-mv3`.
2. The card should say **Popyomi**, version `0.1.0`. Open the popup. The header should show **Popyomi**. Mode, Languages, and Account should still work.
3. Open a Pixiv artwork such as `https://www.pixiv.net/en/artworks/127177883`. In Translation, region outlines, hover, and the click panel should look unchanged. In DevTools, `<html>` should have `data-popyomi-mode`, `data-popyomi-illust`, and `data-popyomi-pages`. The overlay host should be `<popyomi-overlay>`.
4. Open a listing page such as `https://www.pixiv.net/en/tags/manga`. Thumbnails that have a translation should still show language pills. The tag host should be `<popyomi-tag>`.
5. Switch the popup to **Disabled**. The overlay and listing tags should disappear.
6. Optional: `pnpm build:beta`, load `.output/chrome-mv3-beta`. The card should say **Popyomi BETA**, and the description should include `THIS EXTENSION IS FOR BETA TESTING`.
7. Optional: `pnpm zip:beta`. The zip is `.output/popyomi-0.1.0-chrome-beta.zip`.
8. Optional leftover search:

```text
rg -i 'pixiv[-_ ]?lingo|\bpl-' --hidden -g '!.git' -g '!node_modules' -g '!.output' -g '!.wrangler'
```

Hits should be limited to historical step guides, earlier roadmap step sections, ADR 0012 and ADR 0013 text that names the old identifiers, and the step 37 scope that records the old name.

## Validate in Firefox

1. `pnpm build:firefox`.
2. Open `about:debugging#/runtime/this-firefox`.
3. Choose **Load Temporary Add-on** and select `.output/firefox-mv2/manifest.json`.
4. Repeat the Chrome checks: the add-on name **Popyomi**, the popup heading, artwork overlay, listing tags, and Disabled.
5. The unpacked manifest should set `browser_specific_settings.gecko.id` to `popyomi@sparkilambda`.
6. Optional: `pnpm build:beta:firefox`, load `.output/firefox-mv2-beta`. The name should be **Popyomi BETA**, and the gecko id should be `popyomi-beta@sparkilambda`.
7. Firefox may warn that the add-on has no extension id when loaded temporarily, and the production build logs a data-collection warning. Temporary loading should still succeed.

## Pixiv URLs

- Live validation artwork: `https://www.pixiv.net/en/artworks/127177883`.
- Same artwork without a language prefix: `https://www.pixiv.net/artworks/127177883`.
- Listing page: `https://www.pixiv.net/en/tags/manga`.
- Playwright still uses the saved `111` fixture. That id is for automated tests, not live Pixiv pages.
- Not an artwork: `https://www.pixiv.net/en/` and `https://www.pixiv.net/en/users/<id>`. The overlay should not appear.

## Expected results

- Chrome and Firefox show **Popyomi** in the extensions list, the toolbar, and the popup.
- Overlay, listing tags, Browse, profile, and moderation pages look the same as before, with the new prefixes in the DOM.
- Disabled mode still draws nothing.
- Beta packages use **Popyomi BETA** and the beta gecko id.
- Production and beta bundles contain no fixture marker.

## Cutover runbook

You run these commands. The agent does not create Workers, change GitHub settings, or delete Cloudflare resources.

The new D1 databases already exist and are empty. After this branch is on `main`, CI applies migrations and deploys the new Workers.

1. Set the repository variable `WXT_API_BASE_URL` to `https://popyomi-api.<account>.workers.dev`. Update the local `.env` to the same origin when you want a production-channel build. Local review can keep `http://localhost:8787`.
2. Rename the GitHub repository:

   ```text
   gh repo rename Popyomi
   git remote set-url origin https://github.com/sparkilambda/Popyomi.git
   ```

   GitHub redirects the old URL. Current docs use `https://github.com/sparkilambda/Popyomi`.

3. After this branch is merged to `main`, confirm `deploy-staging` applies migrations and then deploys `popyomi-api-staging`. Then set the staging secret. A secret cannot be attached until that Worker exists.

   ```text
   pnpm exec wrangler secret put AUTH_SECRET --config worker/wrangler.toml --env staging
   ```

   `GET /health` on `https://popyomi-api-staging.<account>.workers.dev` should return `{"ok":true}`. Seed staging only if you need operator data:

   ```text
   pnpm api:seed:local
   pnpm exec wrangler d1 execute popyomi-staging --remote --config worker/wrangler.toml --env staging --file worker/.wrangler/seed.sql
   ```

4. Push `v` plus the current `package.json` version on a commit that is on `main`. Confirm the `production` environment waits for a reviewer. After approval, confirm migrations run, then `popyomi-api` deploys. Set the production secret:

   ```text
   pnpm exec wrangler secret put AUTH_SECRET --config worker/wrangler.toml --env production
   ```

   `GET /health` on `https://popyomi-api.<account>.workers.dev` should return `{"ok":true}`.

5. After the new Workers answer, delete the old resources:

   ```text
   pnpm exec wrangler delete --name pixiv-lingo-api-staging --config worker/wrangler.toml
   pnpm exec wrangler delete --name pixiv-lingo-api --config worker/wrangler.toml
   pnpm exec wrangler d1 delete pixiv-lingo-staging --config worker/wrangler.toml
   pnpm exec wrangler d1 delete pixiv-lingo-production --config worker/wrangler.toml
   ```

6. Any earlier signed Firefox add-on with id `pixiv-lingo-beta@sparkilambda` is a different add-on. Testers install `popyomi-beta@sparkilambda`. The Chrome private listing name updates on the next upload in step 38.

## Known limitations

- The GitHub repository rename, the `WXT_API_BASE_URL` variable, Worker deploys, secrets, and deletion of the old Workers and databases are operator steps. They are not done by this branch.
- Staging and production D1 start empty. Accounts, regions, and translations on the old databases are not copied.
- Store upload is step 38. The landing page is step 39.
- Historical step guides keep the old name as a record of what shipped then.
