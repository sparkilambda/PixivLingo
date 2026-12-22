# Step 15: Remote-only builds

- Branch: `step/15-remote-only`
- Status: Ready for review

## What changed

- Production Chrome and Firefox builds always talk to the Worker. `pnpm build`, `pnpm build:firefox`, `pnpm dev`, and `pnpm dev:firefox` fail when `WXT_API_BASE_URL` is unset, blank, or not an `http` or `https` URL. See [ADR 0011](../adr/0011-remote-only-builds.md).
- Mock stays available through `WXT_USE_MOCK=true`. The mock scripts are `pnpm build:mock`, `pnpm build:mock:firefox`, `pnpm dev:mock`, and `pnpm dev:mock:firefox`. Mock output goes to `.output/chrome-mv3-mock` and `.output/firefox-mv2-mock`, so it does not overwrite a production folder.
- `src/lib/provider/select.ts` loads `MockProvider` only when that compile-time flag is on. Production bundles leave out `MockProvider` and the fixtures.
- The popup **Data source** fieldset and `local:providerSource` are gone. A leftover stored value is ignored.
- Unit tests set the mock flag. `pnpm e2e` builds the mock Chrome extension and loads `.output/chrome-mv3-mock`.
- `pnpm check:bundle` fails if `.output/chrome-mv3` or `.output/firefox-mv2` is missing, or if either folder still contains the fixture marker. If a mock output folder exists, the check also fails when that folder lacks the marker.
- CI reads the production API origin from the GitHub Actions repository variable `WXT_API_BASE_URL`.

## Prerequisites

- Node 24 and pnpm 12. From the repo root: `pnpm install`.
- Current Chrome or Chromium, and Firefox.
- Copy `.env.example` to `.env` so `WXT_API_BASE_URL` is `http://localhost:8787`. Production builds and ordinary dev need that file. Rebuild after creating or changing `.env`.
- Remote review: run `pnpm api:migrate:local`, `pnpm api:seed:local`, and `pnpm api:dev`. Leave the Worker running.
- Fixture review without the Worker: use the mock scripts. Those builds may omit `WXT_API_BASE_URL`.
- Set the GitHub repository variable `WXT_API_BASE_URL` to the deployed Worker origin before CI can build this branch. The value is a public URL, not a secret.
- Production builds: `pnpm build` (`.output/chrome-mv3`) and `pnpm build:firefox` (`.output/firefox-mv2`).
- A Pixiv account is not required. Public artwork pages are enough.

## Validate in Chrome

1. Confirm a production build refuses to start without an API URL:

   ```sh
   WXT_API_BASE_URL= pnpm build
   ```

   The command should fail with a message that `WXT_API_BASE_URL` is required unless `WXT_USE_MOCK=true`.

2. With `.env` in place, run `pnpm build`. Open `chrome://extensions`, enable Developer mode, and choose **Load unpacked**. Select `.output/chrome-mv3`.
3. Open the popup. There should be **Mode**, **Languages**, **Account**, and **Debug overlay**. There should be no **Data source** fieldset and no Mock or Remote radios.
4. Confirm the unpacked manifest lists `storage` and host access for `http://localhost/*` and `http://127.0.0.1/*`.
5. Start `pnpm api:dev` if it is not already running. Open `https://www.pixiv.net/en/artworks/127177883` in Translation. Regions should come from local D1, not from the fixture placeholder text. An artwork that is not in D1 should draw no regions.
6. Sign in from the popup if you want to submit. Submitting a region should still ask you to sign in when you are signed out.
7. Switch the popup to **Disabled**. The overlay should disappear.
8. Run `pnpm check:bundle`. It should report that the production bundles contain no fixture marker.
9. Optional fixture review: `pnpm build:mock`, then load `.output/chrome-mv3-mock`. Artwork `111` should show the fixture translation **Hello** on hover. That mock folder is separate from `.output/chrome-mv3`.
10. Optional: `pnpm test` and `pnpm e2e`. Automated tests use mock data and saved Pixiv HTML. They do not call a deployed Worker or live Pixiv.

## Validate in Firefox

1. Confirm the Firefox production build also refuses a missing API URL:

   ```sh
   WXT_API_BASE_URL= pnpm build:firefox
   ```

2. With `.env` in place, run `pnpm build:firefox`.
3. Open `about:debugging#/runtime/this-firefox`.
4. Choose **Load Temporary Add-on** and select `.output/firefox-mv2/manifest.json`.
5. Repeat the Chrome checks: no **Data source** control, Remote reads from local D1, Disabled draws nothing.
6. Optional fixture review: `pnpm build:mock:firefox` and load `.output/firefox-mv2-mock/manifest.json`.
7. Firefox may warn that the add-on has no extension id, and the production build logs a data-collection warning. Temporary loading should still succeed.

## Pixiv URLs

- Remote review against local D1, after seeding: `https://www.pixiv.net/en/artworks/127177883`.
- Same artwork without a language prefix: `https://www.pixiv.net/artworks/127177883`.
- Not an artwork: `https://www.pixiv.net/en/`. The overlay should not appear.
- Fixture review with a mock build: `111` and `333` are unit and Playwright ids. They are not live Pixiv pages. Playwright still uses the saved `111` and `333` fixtures.

## Expected results

- A production or ordinary dev command fails without `WXT_API_BASE_URL`.
- The popup has no data-source switch. Production builds always use the Worker.
- Mock scripts write a separate output folder and still serve fixtures.
- `pnpm check:bundle` passes only when the production folders exist and contain no fixture marker.
- Disabled still draws nothing and does not fetch.
- `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`, `pnpm build:firefox`, `pnpm check:bundle`, and `pnpm e2e` exit 0. The two production builds need `WXT_API_BASE_URL`.

## Known limitations

- There is no runtime way to switch a production build back to mock. Fixture review uses the mock scripts.
- CI cannot build this branch until the repository variable `WXT_API_BASE_URL` is set.
- Popup layout, language search, and always-visible region outlines are step 16.
- Fixture boxes for `127177883` are placeholders and will not line up with the real artwork. After seeding, local D1 serves those same placeholder regions.
