# ADR 0004: Backend and sign-in

- Status: Accepted
- Date: 2026-12-19
- Sign-in method superseded by [ADR 0009](0009-mail-provider.md) (2026-12-21).

## Context

Steps 04–07 read translations from `MockProvider`. Steps 09–12 need a hosted backend: stored regions and candidates, a signed-in user, votes that follow that user, and later knowledge stats. [AGENTS.md](../../AGENTS.md) and [docs/WORKFLOW.md](../WORKFLOW.md) forbid choosing a database, cloud, or auth vendor without an explicit user decision. This record is that comparison. It adds no application code, SDK, account, or permission.

Step 08 of [docs/ROADMAP.md](../ROADMAP.md) requires a comparison of at least Supabase, Firebase, and Cloudflare Workers with D1, plus how the user would sign in. The user also asked to include DigitalOcean and other price-focused hosts. Figures below were read from the linked vendor pages on 2026-12-19. Prices change; re-check the source before paying.

The user chose on 2026-12-20, in the step 08 review: Cloudflare Workers with D1, email one-time codes, signed-out reads, no OAuth provider yet, and an Asia-Pacific D1 location hint. That choice is recorded in **Decision**. Step 09 may start after this acceptance. This record still adds no application code, SDK, account, or permission.

## Requirements

These come from steps 09–12 and [docs/ARCHITECTURE.md](../ARCHITECTURE.md).

**Data.** Users. `regions` (illust id, page index, normalized 0..1 box, Japanese `original`). `candidates` (region, BCP-47 language, text, author, score). `votes` (one per user per candidate, changeable; step 11). A moderation flag on each submission (length, empty text, or duplicate; step 10). Optional per-user knowledge stats (step 12). No Pixiv image bytes. Everything is keyed by illust id.

**Access.** Mostly reads: `getRegions` and `getTranslations` on an artwork view, cached for the current artwork. Writes are rare: sign-in, later submit, rate, and knowledge. Reads should stay cheap per request. A signed-out user can read regions and translations, and can play Study without recording progression. A signed-out user cannot submit, vote, or write anything else to the server. Step 09 still requires the popup to sign in and sign out.

**Authorization.** Writes need a signed-in user. A user may change only their own vote and their own submissions. The check has to run on the server: row-level rules, or API code that applies the same rule. The extension bundle is public, so a key shipped in it is not a secret.

**Runtime.** Only the background worker calls the backend. Chrome runs that worker as an MV3 service worker. Firefox runs it as an MV2 background page. The worker can use `fetch`. It must not depend on a long-lived socket. Manifest V3 forbids remotely hosted code, so any SDK is bundled. Bundle size matters.

**Sign-in.** Started from the popup, and workable in both Chrome and Firefox. Tokens live in extension storage. The worker refreshes them. Candidates:

- `identity.launchWebAuthFlow` with Google, GitHub, or Discord. Needs the `identity` permission and a redirect URL per browser (`https://<id>.chromiumapp.org/` on Chrome, an `extensions.allizom.org` URL on Firefox).
- An email one-time code typed into the popup. Needs no extra permission and no redirect. Needs a mail sender that can reach any address.
- An anonymous account that can be upgraded later.

**Permissions.** Today the manifest requests `storage` only, and host access is the Pixiv content-script match ([ADR 0002](0002-settings-storage.md)). A backend adds a host permission for the API origin. OAuth via `launchWebAuthFlow` also adds `identity`. Both are recorded here so a later step does not add them silently. [AGENTS.md](../../AGENTS.md) still limits Pixiv hosts to `https://*.pixiv.net/*` and `https://i.pximg.net/*`.

**Price.** Weighted heavily. The cost section estimates a monthly bill at three scales. Free-tier traps are called out: project pausing, daily read caps, egress, and mail quotas.

**Other.** Lock-in and export. Ops burden (backups, patching, uptime). Local development, so CI never calls a live backend. Rate limiting. Data region, which the step 13 privacy policy will have to match.

## Decision

- Backend: Cloudflare Workers with D1. The worker exposes a small JSON API. The extension background worker calls it with `fetch`. No vendor SDK is required in the extension.
- Sign-in: an email one-time code typed into the popup. No OAuth provider in the first backend steps. OAuth stays open as a later enhancement, and would need a new decision before the `identity` permission is added. The sign-in method is superseded by [ADR 0009](0009-mail-provider.md) (2026-12-21).
- Signed-out users may fetch regions and translations, and may play Study. Study results are not recorded for a signed-out user. Writes require a signed-in user.
- Data location: create each D1 database with the Asia-Pacific location hint (`apac`). That hint is not a jurisdiction guarantee. D1 does not offer a South America location. The step 13 privacy policy should say the primary database is placed in Asia-Pacific, and should not promise a country.
- Environments: local Wrangler with local D1 for development; a separate Worker and D1 database for staging; a separate Worker and D1 database for production. Staging and production databases are both created with the `apac` hint.
- The mail sender for the one-time codes is still unchosen. It stays a follow-up. No monthly budget ceiling was set.

## Workload used for the cost estimate

One "API read" is one `getRegions` or `getTranslations` call. A month is 30 days. Response bodies are small JSON, so egress stays inside the included allowance until the popular scale, except where a vendor bills per document or per row.

| Scale   | Monthly users | API reads / day | API reads / month | Notes used below                                  |
| ------- | ------------- | --------------- | ----------------- | ------------------------------------------------- |
| Hobby   | 100           | 10,000          | 300,000           | Fits most free tiers if the project is not paused |
| Growing | 5,000         | 500,000         | 15,000,000        | Past several free daily caps                      |
| Popular | 50,000        | 5,000,000       | 150,000,000       | Egress and per-read billing start to matter       |

Firestore and D1 do not bill "API reads". The estimate assumes one API read touches about 8 documents on Firestore, or about 20 rows on D1, and that queries are indexed. A missing index multiplies D1 rows read. These are planning figures, not quotes.

Sign-in mail is separate. Hobby might send a few hundred codes a month. Growing and popular need a paid mail sender if sign-in is an email code. That cost is the same whichever database is chosen, except where the vendor already includes production mail.

## Options

| Option                                                      | Why it might fit                                                                                                                                                                                                                                                                                                                            | Why it might not                                                                                                                                                                                                                                                                                                                                                                      |
| ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Supabase (Postgres, Auth, row-level security)               | Relational schema matches regions, candidates, and votes. Row-level security can express "own vote only". Auth includes email one-time codes, social providers, and anonymous sign-in. The worker can call the REST API with `fetch` and the anon key plus the user token. SQL export is straightforward. Local CLI exists for development. | Free projects pause after 1 week of inactivity. Production mail needs custom SMTP; the built-in mailer sends 2 emails per hour and only to project team addresses, on every plan. Pro starts at $25/month. The JavaScript client is optional; bundling it grows the extension.                                                                                                        |
| Firebase (Firestore and Firebase Auth)                      | Generous free document quota for a hobby. Auth covers email/password, email link, anonymous, and `signInWithCredential`. Google sign-in is a natural fit. No server to patch.                                                                                                                                                               | Document reads are billed per document, so a popular read-heavy extension gets expensive. The data model is not relational, and ranking votes means extra documents or counters. MV3 blocks `signInWithPopup` unless an offscreen document loads a hosted page. Email-link sign-in is capped at 5 emails/day on Spark. Lock-in is high. The web SDK is large for a background worker. |
| Cloudflare Workers with D1                                  | Lowest paid floor in this comparison: Workers Paid is $5/month, and D1 has no egress charge. The worker is plain `fetch` from the extension, with no vendor SDK required. SQLite export is a file. Time Travel keeps 7 days on Free and 30 days on Paid.                                                                                    | No built-in end-user auth. Step 09 would implement sessions, or add an auth library, plus a mail sender or OAuth. Free D1 stops at 500 MB and 5 million rows read per day. A paid database caps at 10 GB. Each database is single-threaded. Authorization is code in the worker, not row-level security.                                                                              |
| DigitalOcean Droplet (Postgres or PocketBase, self-managed) | Predictable VM price from $4/month. Full control of region, backups, and auth. A 1 GiB Basic Droplet is $6/month and includes 1,000 GiB transfer.                                                                                                                                                                                           | The project operates the OS, TLS, patches, and backups. Weekly backups add 20% of the Droplet price. No managed auth unless PocketBase or another server is installed. A single VM is a single point of failure.                                                                                                                                                                      |
| DigitalOcean App Platform plus Managed PostgreSQL           | Managed runtime and managed Postgres. App Platform containers start at $5/month. The smallest Postgres node is $15.15/month.                                                                                                                                                                                                                | About $20/month before auth exists. Auth is still custom or a separate service. The $7 development database is destroyed with the app and is not a production store. More expensive than a Droplet or Workers for this read path.                                                                                                                                                     |
| PocketBase on a Hetzner VPS                                 | One binary with SQLite, email one-time codes, OAuth2, and API rules. EU regions and a large included traffic allowance. Regular Performance CPX02 is listed from €5.49/month excl. VAT. CPX22 (2 vCPU, 4 GB) is listed from €16.99/month excl. VAT.                                                                                         | Self-managed, like the Droplet. The cheaper Cost-Optimized plans (CX23 from €5.99/month incl. IPv4) were listed "not available" on 2026-12-19. PocketBase's browser OAuth helper expects a realtime subscription and a popup, which fits the extension poorly; the manual code flow or email OTP fits better. SQLite and one VM limit later scale.                                    |
| Neon Postgres behind a Cloudflare Worker                    | Serverless Postgres, scale to zero, and a free plan with 100 CU-hours and 1 GB storage per project. Managed Better Auth is included. SQL export.                                                                                                                                                                                            | Two vendors. Free compute sleeps after 5 minutes, so the first read after idle is slower. An always-on 0.25 CU on Launch is about 182 CU-hours, above the free 100, and about $19/month at $0.106 per CU-hour before the Worker. Auth still has to be wired for an extension popup. More moving parts than Supabase or Workers plus D1.                                               |

## Cost

Estimated monthly infrastructure cost, excluding tax, a custom domain, and a paid mail sender. "About" means the figure follows from the workload assumptions above.

| Option                                       | Hobby                                                                                                                                                                                                      | Growing                                                                                                                                                                                                                                        | Popular                                                                                                                                                                     |
| -------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Supabase                                     | $0 on Free, if the project is used at least weekly. 500 MB database, 5 GB egress, 50,000 auth MAU.                                                                                                         | $25 Pro. 15 million REST calls are inside "unlimited API requests". Egress at ~2 KB per read is ~30 GB, inside 250 GB.                                                                                                                         | About $30. Pro $25 plus ~50 GB egress over 250 GB at $0.09/GB, if each read is ~2 KB (150 million × 2 KB ≈ 300 GB). A larger compute size is extra; Pro includes one Micro. |
| Firebase                                     | $0 on Spark if document reads stay under 50,000/day. At 8 documents per API read, hobby is ~80,000 document reads/day, already over that cap.                                                              | Blaze required. ~120 million document reads/month, minus 50,000/day free, at $0.03 per 100,000, is about $35, plus writes.                                                                                                                     | About $360 in document reads alone (about 1.2 billion reads/month at $0.30 per million), before egress above 10 GiB.                                                        |
| Cloudflare Workers + D1                      | $0 on Free. 10,000 requests/day is under the 100,000/day Workers cap. At 20 rows per API read, hobby is about 200,000 rows/day, under the 5 million free cap.                                              | $5 Workers Paid. 15 million requests are over the 10 million included, so about $6.50. At 20 rows per API read, growing is about 10 million rows/day, over the free D1 cap, so Paid is required. Paid includes 25 billion rows read per month. | About $47. Workers $5 + 140 million extra requests × $0.30/million. D1 rows read, even at 20 rows per API read, stay inside 25 billion. No D1 egress fee.                   |
| DigitalOcean Droplet                         | $6 for 1 GiB, or $7.20 with weekly backups.                                                                                                                                                                | $12 for 2 GiB / 1 vCPU, or $14.40 with weekly backups.                                                                                                                                                                                         | $24 for 4 GiB / 2 vCPU, or $28.80 with weekly backups. Transfer allowances are far above this workload.                                                                     |
| DigitalOcean App Platform + Managed Postgres | $5 container + $15.15 Postgres ≈ $20.                                                                                                                                                                      | Same floor, unless the container or database is scaled up. A 2 GiB Postgres node is $30.45.                                                                                                                                                    | About $12–$25 for the app plus $30–$61 for Postgres, still before auth.                                                                                                     |
| PocketBase on Hetzner                        | CPX02 from €5.49/month excl. VAT, or CPX22 from €16.99/month excl. VAT, if Cost-Optimized is still unavailable. CX23 is €5.99/month incl. IPv4 when it can be ordered. Location changes the Hetzner price. | Same VM until CPU or disk needs the next size.                                                                                                                                                                                                 | A larger CPX or a second machine. Still cheap in currency, expensive in operator time.                                                                                      |
| Neon + Worker                                | $0 if the database can sleep and 100 CU-hours is enough.                                                                                                                                                   | About $5 Worker plus Neon compute. Always-on 0.25 CU on Launch is about $19, plus storage.                                                                                                                                                     | Worker request charges as in the D1 row, plus Neon CU-hours that grow with load.                                                                                            |

Mail, if sign-in is an email code: [Resend](https://resend.com/pricing) lists a free tier of 3,000 transactional emails per month, capped at 100 per day, and Pro from $20/month. Supabase and PocketBase still need some SMTP provider like this before real users can receive a code. Firebase email-link sign-in uses Firebase's own mail, capped at 5 sends per day on Spark and 25,000 per day on Blaze ([Authentication limits](https://firebase.google.com/docs/auth/limits)).

Sources, read 2026-12-19:

- [Supabase pricing](https://supabase.com/pricing), [passwordless email](https://supabase.com/docs/guides/auth/auth-email-passwordless), [custom SMTP](https://supabase.com/docs/guides/auth/auth-smtp)
- [Firebase pricing](https://firebase.google.com/pricing), [Firestore pricing](https://cloud.google.com/firestore/pricing), [Chrome extension auth](https://firebase.google.com/docs/auth/web/chrome-extension)
- [Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/), [D1 pricing](https://developers.cloudflare.com/d1/platform/pricing/), [D1 limits](https://developers.cloudflare.com/d1/platform/limits/), [D1 data location](https://developers.cloudflare.com/d1/configuration/data-location/)
- [Droplet pricing](https://www.digitalocean.com/pricing/droplets), [App Platform pricing](https://www.digitalocean.com/pricing/app-platform), [Managed Databases pricing](https://www.digitalocean.com/pricing/managed-databases)
- [Hetzner Cost-Optimized](https://www.hetzner.com/cloud/cost-optimized/), [Hetzner Regular Performance](https://www.hetzner.com/cloud/regular-performance/), [PocketBase authentication](https://pocketbase.io/docs/authentication/)
- [Neon pricing](https://neon.com/pricing)

## Sign-in

| Method                                             | Chrome                                                           | Firefox                                                                                         | Extra permission                               | Fits which backends                                                                                                              |
| -------------------------------------------------- | ---------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- | ---------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| Email one-time code in the popup                   | Works. The popup posts the email, then the code.                 | Same.                                                                                           | None beyond the API host permission.           | Supabase OTP, PocketBase OTP, Firebase email/password or a custom code, Workers if the worker sends the mail.                    |
| Google, GitHub, or Discord via `launchWebAuthFlow` | Redirect `https://<extension-id>.chromiumapp.org/`.              | `browser.identity.launchWebAuthFlow`, redirect on `extensions.allizom.org`. Register both URLs. | `identity`, plus the API host.                 | Any backend that can verify the provider token or finish the code exchange on the server. The client secret stays on the server. |
| Firebase `signInWithPopup`                         | Blocked in MV3 unless an offscreen document loads a hosted page. | Not the Chrome offscreen path. A shared Firefox flow is extra work.                             | `offscreen` on Chrome, and a hosted auth page. | Firebase only.                                                                                                                   |
| Anonymous, then upgrade                            | Works if the backend supports it.                                | Same.                                                                                           | None beyond the API host.                      | Supabase anonymous sign-in, Firebase anonymous auth. Votes could start before a real account exists.                             |

Email codes avoid the `identity` permission and the two redirect URLs. They fail closed when mail is misconfigured: Supabase's built-in mailer will not deliver to ordinary users, and Firebase email links barely send on Spark. OAuth avoids that mail dependency and adds the permission plus provider apps for each browser.

Tokens, whichever method wins: store the access token and refresh token in extension storage, refresh in the background worker, and never put a service-role key or SMTP password in the repo or the extension. The public anon key, if the chosen backend uses one, is not a credential; row-level rules still have to deny other users' writes.

## Recommendation

The recommendation below is what the user accepted on 2026-12-20. **Decision** is the binding record.

**Cloudflare Workers with D1**, with the worker exposing a small JSON API, and **email one-time codes** as the first sign-in method.

Why this pick, with price weighted heavily:

- Hobby stays on the free Workers and D1 plans if queries are indexed and the database stays under 500 MB.
- Growing is about $5–$7/month. Supabase Pro is $25. DigitalOcean managed Postgres plus an app is about $20 before auth. Firebase is cheaper than Supabase at the growing scale only after Blaze is on, and it becomes the expensive option at the popular scale because each document read is billed.
- Popular stays around $47/month on Workers request pricing, with no D1 egress charge. The same read volume on Firestore is hundreds of dollars in document reads.
- The extension already talks to the background worker, and the background worker can `fetch` a JSON API. No vendor SDK has to be bundled.
- D1 is SQLite. A dump is a file. Leaving later is a schema migration, not a rewrite of a document model.

What this pick costs in engineering:

- Step 09 has to implement sign-in, session refresh, and "this user may write only their own rows" in worker code. Supabase would provide those pieces.
- Email codes need a mail sender. The Resend free tier covers hobby if sends stay under 100 per day. Growing needs a paid mail plan or OAuth.
- Free D1 stops answering when the daily row-read cap is hit. Paid removes that cap. The 10 GB database cap is enough for text rows for a long time, and it is a hard ceiling.
- A custom domain is optional. The first host permission can be the `workers.dev` origin, then narrowed if a custom domain is added.

Choose **Supabase** instead if the priority is the smallest step 09 and built-in row-level security, and a $25/month floor is acceptable. Do not stay on Supabase Free for a real user base: the project pauses after a week of inactivity, and the built-in mailer cannot send codes to those users.

Choose **Firebase** only if document pricing at the popular scale is acceptable and the team wants Google's auth. The MV3 popup caveat and the per-document read bill are the reasons it is not the recommendation.

Self-managed Droplets, Hetzner, and PocketBase can be cheaper in cash than Supabase and still lose on operator time: patches, TLS, backups, and a single VM. They are reasonable if the user wants to run the server. They are a poor default for this extension.

Neon behind a Worker keeps Postgres and can be inexpensive, but it adds a second vendor and cold starts, without beating D1 on price for this read pattern.

## Consequences

Step 09 implements the read path and sign-in. Until that step, the extension stays on `MockProvider`.

- Add a host permission for each Worker origin the extension calls: local development, staging, and production. Do not add `identity`. OAuth is deferred.
- Keep secrets out of the repo. The API base URL comes from a `WXT_` env var. `.env` stays untracked. Mail-sender keys and session secrets live in Wrangler secrets, not in the extension.
- Implement `RemoteProvider.getRegions` and `getTranslations` against the Worker, with a setting that switches mock and remote. Those two reads work while signed out.
- Add popup sign-in and sign-out with an email one-time code. The Worker sends the mail, stores a hashed code or equivalent, and issues a session the background worker keeps in extension storage.
- Step 09's schema covers regions, candidates, and the signed-in user. Writes beyond auth wait for later steps. A signed-out request that tries to write is rejected.
- Worker code enforces "this user may write only their own rows". There is no row-level security product underneath D1.
- Create staging and production D1 databases with `--location=apac`. Apply the same migrations to local, staging, and production.
- Keep CI on `MockProvider` or local D1. Automated tests do not call the live backend, and they still do not call Pixiv.
- Free-plan daily caps still apply. Growing traffic needs Workers Paid.
- Step 13's privacy policy has to name Cloudflare, the Asia-Pacific primary location, and what is stored: account email, votes, submissions, and later knowledge stats. Pixiv image bytes stay out of that store.

## Open questions

Answered on 2026-12-20:

1. Backend and sign-in: Cloudflare Workers with D1, and email one-time codes.
2. Signed-out users can read regions and translations, and can play Study without recording progression. They cannot submit or otherwise write to the server.
3. No OAuth provider for now. Leave that open for a later enhancement.
4. No monthly budget ceiling was named. The free Workers and D1 plans are acceptable until their daily caps are hit.
5. Data region: Asia-Pacific location hint (`apac`).

Still open, and not blocking step 09's design: which transactional mail provider sends the codes, and whether the API uses a custom domain or `workers.dev`.

## Alternatives rejected

- Supabase was rejected because Pro starts at $25/month, Free pauses after a week of inactivity, and the built-in mailer cannot send codes to ordinary users.
- Firebase was rejected because Firestore bills per document read, the data model is not relational, and MV3 Google sign-in needs an offscreen hosted page.
- A DigitalOcean Droplet, App Platform plus Managed Postgres, and PocketBase on Hetzner were rejected because they add server operations the Workers option avoids, and the managed DigitalOcean pair costs more before auth exists.
- Neon behind a Worker was rejected because it adds a second vendor and cold starts without beating D1 on price for this read path.
- OAuth via `launchWebAuthFlow` was deferred, not rejected forever. The first sign-in method is an email code, so step 09 does not add the `identity` permission.
- An EU or US jurisdiction was not chosen. The user picked the Asia-Pacific location hint, which favors Pixiv readers over a legal residency boundary.
