# Step 09: Backend and RemoteProvider

- Branch: `step/09-remote-provider`
- Status: Done

## What changed

- A Cloudflare Worker in `worker/` serves signed-out reads for regions and translations, plus email-code sign-in, session check, and sign-out. D1 stores users, hashed login codes, hashed session tokens, regions, and candidates. There is no submit or vote API yet.
- Local Wrangler prints the sign-in code to the console. A deployed Worker with no mail sender returns that mail is unavailable.
- `RemoteProvider` reads from that API. The popup has a **Data source** switch (Mock or Remote) and an **Account** section for sign-in and sign-out. The default data source is Mock.
- When `WXT_API_BASE_URL` is set, the manifest gains a host permission for that host. The pattern omits the port so Firefox accepts it. Session tokens stay in extension storage.
- [ADR 0005](../adr/0005-remote-api-and-sessions.md) records the API contract, session design, and mock/remote setting. [ADR 0004](../adr/0004-backend-and-sign-in.md) is unchanged.

## Prerequisites

- Node 24 and pnpm 12. From the repo root: `pnpm install`.
- Current Chrome or Chromium, and Firefox.
- Copy `.env.example` to `.env`. Copy `worker/.dev.vars.example` to `worker/.dev.vars` and replace the placeholder secret.
- Start the local API: `pnpm api:migrate:local`, `pnpm api:seed:local`, then `pnpm api:dev`. Leave that process running.
- Production builds: `pnpm build` (`.output/chrome-mv3`) and `pnpm build:firefox` (`.output/firefox-mv2`). Rebuild after creating `.env`, or the Remote option stays disabled.
- A Pixiv account is not required. Public artwork pages are enough.
- A Cloudflare account is needed only if you later create staging or production. This review can stay on local Wrangler.

## Validate in Chrome

1. `pnpm install`, create `.env` and `worker/.dev.vars`, migrate, seed, and start `pnpm api:dev`.
2. `pnpm build`. Open `chrome://extensions`, enable Developer mode, and choose **Load unpacked**. Select `.output/chrome-mv3`.
3. Confirm the unpacked manifest lists `storage` and host access for `http://localhost/*` and `http://127.0.0.1/*`. A build without `.env` should list only `storage`.
4. Open the popup. **Data source** should default to **Mock**. Translation on artwork `127177883` should still show fixture translations.
5. Switch **Data source** to **Remote**. Reload the artwork. The same fixture posts should appear, now from local D1. An unknown artwork should draw no regions.
6. In **Account**, enter an email and press **Send code**. This local build does not send email. The Wrangler terminal should print a six-digit code. Close the popup, open it again, and confirm the code field is still there. Enter the code and press **Sign in**. The popup should say you are signed in as that email.
7. Press **Sign out**. The email field should return. Requesting another code immediately should show the throttle message. A wrong code should say the code is wrong or expired.
8. Switch back to **Mock**. Fixture translations should still work with the local API stopped.
9. Switch the popup to **Disabled**. The overlay should disappear and the content script should not fetch.
10. Optional: `pnpm test` and `pnpm e2e`. Automated tests use local D1 or fixtures. They do not call a deployed Worker or live Pixiv.

## Validate in Firefox

1. Keep the local API running. `pnpm build:firefox`.
2. Open `about:debugging#/runtime/this-firefox`.
3. Choose **Load Temporary Add-on** and select `.output/firefox-mv2/manifest.json`.
4. Confirm the Firefox manifest lists `storage`, `http://localhost/*`, and `http://127.0.0.1/*`. Reload the temporary add-on after a rebuild.
5. Repeat the Chrome checks: Mock default, Remote reading the seeded posts, sign-in with the console code, sign-out, and Disabled drawing nothing.
6. Firefox may warn that the add-on has no extension id, and the production build logs a data-collection warning. Temporary loading should still succeed. A temporary add-on does not show a permission prompt; Firefox grants the localhost host access from the manifest. Confirm the add-on card lists that access if Remote mode cannot reach the API.

## Pixiv URLs

Remote mode currently serves the same fixture posts as Mock. Use a live artwork that exists on Pixiv. Artwork `127177883` is seeded, so Mock and Remote both draw its placeholder regions.

- Live validation artwork: `https://www.pixiv.net/en/artworks/127177883`.
- Same artwork without a language prefix: `https://www.pixiv.net/artworks/127177883`.
- Playwright still uses the saved `111` and `333` fixtures. Those ids are for automated tests, not live Pixiv pages.
- Not an artwork: `https://www.pixiv.net/en/` and `https://www.pixiv.net/en/users/<id>`.

## Expected results

- Signed-out Remote mode shows the seeded regions and translations.
- Sign-in and sign-out work in the popup. The session survives closing the popup. After **Send code**, closing the popup still leaves the code field available.
- Mock remains the default. CI and Playwright stay on fixtures.
- Disabled still draws nothing and does not fetch.
- `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`, `pnpm build:firefox`, and `pnpm e2e` exit 0.

## Staging and production

Do these only when you want hosted databases. Staging and production are separate Workers and D1 databases. You can stop after staging. Log in first:

```text
pnpm exec wrangler login
pnpm exec wrangler whoami
```

Create each database with the Asia-Pacific hint, then paste the UUID from the command output over the matching placeholder in `worker/wrangler.toml`. Commit those ids with the rest of the Wrangler config. `AUTH_SECRET` stays a Wrangler secret.

```text
pnpm exec wrangler d1 create pixiv-lingo-staging --location=apac --config worker/wrangler.toml
pnpm exec wrangler d1 create pixiv-lingo-production --location=apac --config worker/wrangler.toml
```

Apply migrations after the ids are in `wrangler.toml`. Deploy before `secret put`. A secret cannot be attached until that Worker exists.

```text
pnpm exec wrangler d1 migrations apply pixiv-lingo-staging --remote --config worker/wrangler.toml --env staging
pnpm exec wrangler deploy --config worker/wrangler.toml --env staging
pnpm exec wrangler secret put AUTH_SECRET --config worker/wrangler.toml --env staging
```

The first Worker on a Cloudflare account needs a `workers.dev` subdomain. That name is one per account, so pick a suffix you want on every Worker there. Wrangler may prompt for it. You can also register it at `https://dash.cloudflare.com/<account-id>/workers/onboarding`.

`pnpm api:seed:local` writes only local D1. Seed a hosted database from the same fixture SQL:

```text
mkdir -p worker/.wrangler
node --experimental-strip-types -e "import { writeFileSync } from 'node:fs'; import { seedSql } from './worker/scripts/seed-sql.ts'; writeFileSync('worker/.wrangler/seed.sql', seedSql());"
pnpm exec wrangler d1 execute pixiv-lingo-staging --remote --config worker/wrangler.toml --env staging --file worker/.wrangler/seed.sql
```

Repeat migrate, deploy, secret, and seed with `--env production` and `pixiv-lingo-production` when you want production.

To point a local extension build at staging, set `WXT_API_BASE_URL` in `.env` to the deployed `https://pixiv-lingo-api-staging.<subdomain>.workers.dev` URL, rebuild, and switch the popup **Data source** to **Remote**. `GET /health` on that origin should return `{"ok":true}`.

Until a mail sender is chosen, a deployed Worker will refuse `POST /v1/auth/code` with mail unavailable. Signed-out reads still work after the database is seeded.

## Known limitations

- Submit, remote votes, and knowledge writes are later steps.
- No real mail provider. Local sign-in prints the code in the Wrangler console. The popup says that no email is sent. Deployed sign-in waits for that follow-up.
- Staging and production are documented, not created by this step.
- The default data source stays Mock.
- Playwright covers Chromium only, and still uses Mock. Firefox is checked by hand.
- Fixture boxes for `127177883` are placeholders and will not line up with the real artwork.
