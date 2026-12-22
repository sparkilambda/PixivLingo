# Step 24: Test builds

- Branch: `step/24-test-builds`
- Status: Ready for review

## What changed

- Tester packages use `WXT_RELEASE_CHANNEL=beta`. The extension name is `PixivLingo BETA`, and the description includes `THIS EXTENSION IS FOR BETA TESTING`. Output goes to `.output/chrome-mv3-beta` and `.output/firefox-mv2-beta`. See [ADR 0012](../adr/0012-test-distribution.md).
- `package.json` version is `0.1.0`. WXT copies that value into both manifests. Each later tester upload needs a higher version.
- New scripts: `pnpm build:beta`, `pnpm build:beta:firefox`, `pnpm zip:beta`, and `pnpm zip:beta:firefox`. Beta zips are named `pixiv-lingo-<version>-chrome-beta.zip` and `pixiv-lingo-<version>-firefox-beta.zip`.
- Firefox manifests set a gecko add-on id, `strict_min_version` 140.0, and the data-collection categories the Worker receives. The tester id is `pixiv-lingo-beta@sparkilambda`. The future public id is `pixiv-lingo@sparkilambda`.
- `pnpm check:bundle` also fails when a beta output folder contains the fixture marker. CI builds the beta packages and does not upload them.
- [docs/PRIVACY.md](../PRIVACY.md) and [docs/STORE.md](../STORE.md) hold the privacy policy and the store fields still pasted in by hand.
- The landing page is now step 25. Release prep is gone from the roadmap.

## Prerequisites

- Node 24 and pnpm 12. From the repo root: `pnpm install`.
- Current Chrome or Chromium, and Firefox 140 or later.
- A Cloudflare account with the staging Worker already created, as in the step 09 guide. Staging D1 ids are already in `worker/wrangler.toml`.
- Copy `.env.example` to `.env`. For tester packages, set `WXT_API_BASE_URL` to the staging origin, for example `https://pixiv-lingo-api-staging.sparkil.workers.dev`. Do not use `http://localhost:8787` for a store or signed tester build.
- Chrome Web Store developer account, if you will upload the private listing.
- addons.mozilla.org account and API keys, if you will sign the Firefox package.
- Trusted tester Google Account emails for the Chrome listing.
- A Pixiv account is not required. Public artwork pages are enough.

## Deploy staging

Log in, migrate, and deploy the staging Worker. `AUTH_SECRET` is gone; password sign-in does not need a Wrangler secret.

```text
pnpm exec wrangler login
pnpm exec wrangler d1 migrations apply pixiv-lingo-staging --remote --config worker/wrangler.toml --env staging
pnpm exec wrangler deploy --config worker/wrangler.toml --env staging
```

`GET /health` on the staging origin should return `{"ok":true}`. CORS is `Access-Control-Allow-Origin: *`, so the extension origin can call the Worker.

Optional: seed staging from the same fixture SQL used locally:

```text
mkdir -p worker/.wrangler
node --experimental-strip-types -e "import { writeFileSync } from 'node:fs'; import { seedSql } from './worker/scripts/seed-sql.ts'; writeFileSync('worker/.wrangler/seed.sql', seedSql());"
pnpm exec wrangler d1 execute pixiv-lingo-staging --remote --config worker/wrangler.toml --env staging --file worker/.wrangler/seed.sql
```

## Validate in Chrome

1. Confirm a beta build refuses to start without an API URL. Temporarily unset `WXT_API_BASE_URL` and run `pnpm build:beta`. It should fail. Restore the staging URL afterwards.
2. Set `.env` to the staging origin. `pnpm build:beta`. Open `chrome://extensions`, enable Developer mode, and choose **Load unpacked**. Select `.output/chrome-mv3-beta`.
3. The card should say **PixivLingo BETA**, version `0.1.0`. The unpacked manifest description should include `THIS EXTENSION IS FOR BETA TESTING`. Host access should be the staging Worker, not localhost.
4. Open the popup. Mode, Languages, and Account should work. Sign up or sign in against staging.
5. Open a public artwork. Translation hover and click should load regions from staging. Disabled should draw nothing.
6. `pnpm zip:beta`. The zip is `.output/pixiv-lingo-0.1.0-chrome-beta.zip`.
7. Optional store upload, after `docs/PRIVACY.md` is on `main` and the repository is public:
   1. Open the [Chrome Web Store Developer Dashboard](https://chrome.google.com/webstore/devconsole).
   2. Add the trusted tester emails under Account.
   3. Upload the beta zip as a new item named **PixivLingo BETA**.
   4. Paste the listing copy from [docs/STORE.md](../STORE.md). Set the privacy policy URL to `https://github.com/sparkilambda/PixivLingo/blob/main/docs/PRIVACY.md`.
   5. Set Distribution visibility to **Private**. Do not use Unlisted.
   6. Submit for review. After approval, send testers the store URL. They must be signed into Chrome with a trusted tester Google Account.

## Validate in Firefox

1. `pnpm build:beta:firefox`.
2. Open `about:debugging#/runtime/this-firefox`.
3. Choose **Load Temporary Add-on** and select `.output/firefox-mv2-beta/manifest.json`.
4. Repeat the Chrome checks: the add-on name **PixivLingo BETA**, version `0.1.0`, staging host, popup, artwork overlay, and Disabled.
5. The temporary add-on is enough for local review. Temporary loading does not need a signed package.
6. `pnpm zip:beta:firefox`. The zip is `.output/pixiv-lingo-0.1.0-firefox-beta.zip`. WXT also writes `.output/pixiv-lingo-0.1.0-sources.zip`.
7. Optional signing for testers on release Firefox:
   1. Create AMO API credentials at [https://addons.mozilla.org/developers/addon/api/key/](https://addons.mozilla.org/developers/addon/api/key/). Keep the issuer and secret out of the repo.
   2. Sign the unpacked beta folder:

      ```text
      pnpm exec web-ext sign --channel=unlisted --source-dir=.output/firefox-mv2-beta --api-key="$AMO_JWT_ISSUER" --api-secret="$AMO_JWT_SECRET"
      ```

      Or upload the Firefox beta zip in the Developer Hub and choose unlisted / self-distribution.

   3. Download the signed `.xpi`. Send that file to testers. They install it in release Firefox 140 or later.
   4. A later tester build needs a higher `package.json` version. Testers reinstall the new `.xpi`. This step does not set `update_url`.

## Pixiv URLs

- Single image: `https://www.pixiv.net/en/artworks/127177883`
- Multi-page: any public multi-page artwork, after **Show all**.
- Not an artwork: `https://www.pixiv.net/en/`

## Expected results

- Beta Chrome and Firefox packages are named **PixivLingo BETA**, version `0.1.0`, and talk to the staging Worker.
- Production `pnpm build` and `pnpm build:firefox` still write `.output/chrome-mv3` and `.output/firefox-mv2`, with the name **PixivLingo**.
- Firefox tester and production builds use different gecko ids.
- Disabled mode still draws nothing.
- `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`, `pnpm build:firefox`, `pnpm build:beta`, `pnpm build:beta:firefox`, and `pnpm check:bundle` exit 0.

## Known limitations

- This step does not publish a public listing. That is step 25, with the landing page.
- Chrome testers need a private listing and a completed store review. The agent does not upload to the store.
- Firefox testers reinstall each signed `.xpi`. There is no automatic update channel.
- Store screenshots are a follow-up and must not re-host Pixiv images.
- CI does not hold store credentials and does not submit packages.
- The privacy policy URL for Chrome is the GitHub file. The landing page republishes it in step 25.
