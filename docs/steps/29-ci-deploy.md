# Step 29: CI deploys Worker and migrations

- Branch: `step/29-ci-deploy`
- Status: Ready for review

## What changed

- [`.github/workflows/ci.yml`](../../.github/workflows/ci.yml) keeps the existing `check` job and adds three jobs that follow [ADR 0013](../adr/0013-deploy-environments.md).
- `plan` runs on pull requests after `check`. It dry-runs `wrangler deploy` for staging and production, then applies every D1 migration to a fresh local database. It uses no Cloudflare credentials and does not deploy.
- `deploy-staging` runs on a push to `main`, or on `workflow_dispatch` from `main`, after `check`. It applies remote D1 migrations, then deploys the staging Worker. Other branches never deploy.
- `deploy-production` runs on a pushed `v*` tag after `check`. It fails unless the tag equals `v` plus the `package.json` version and the tagged commit is on `main`. It then waits on the protected `production` GitHub environment, applies remote D1 migrations, and deploys the production Worker.
- Migrations always run before the Worker deploy. A failed migration stops the job.
- The Cloudflare token and account id live in GitHub environment secrets `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`. Pull request jobs cannot read them.
- The workflow still uses `permissions: contents: read` and does not call Pixiv.
- [docs/WORKFLOW.md](../WORKFLOW.md) and [docs/ARCHITECTURE.md](../ARCHITECTURE.md) point at these jobs. The manual commands in [docs/steps/24-test-builds.md](24-test-builds.md) stay as an operator fallback.

## Prerequisites

- Node 24 and pnpm 12. From the repo root: `pnpm install`.
- Current Chrome or Chromium, and Firefox, only if you also rebuild the extension. This step does not change the extension.
- Copy `.env.example` to `.env` and set `WXT_API_BASE_URL` if `pnpm build` or `pnpm build:firefox` need it. This review does not call the Worker from the extension.
- A GitHub repository with Actions enabled, and a Cloudflare account that already has the staging and production Workers and D1 databases named in `worker/wrangler.toml`.
- Permission to create GitHub environments, environment secrets, and a Cloudflare API token. Do not commit the token, the account id, or any email.

## One-time GitHub and Cloudflare setup

Do this before the first deploy from `main` or a `v*` tag. Pull request `plan` jobs do not need it.

1. In the GitHub repository, open **Settings → Environments** and create `staging`. Under **Deployment branches and tags**, choose **Selected branches and tags** and add the branch `main`.
2. Create the `production` environment. Add yourself as a required reviewer. Under **Deployment branches and tags**, choose **Selected branches and tags** and add the tag pattern `v*`.
3. In Cloudflare, create an API token limited to that one account, with **Account → Workers Scripts → Edit** and **Account → D1 → Edit**. Keep the token and the account id out of the repo.
4. On both the `staging` and `production` environments, add environment secrets `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`. Do not put those values in repository secrets, workflow files, or docs. Use a placeholder such as `<account>` if you write a note for yourself.

## Validate in Chrome

1. Read [`.github/workflows/ci.yml`](../../.github/workflows/ci.yml). Confirm `plan` has no secrets, `deploy-staging` runs only for `main`, `deploy-production` checks the tag against `package.json` and `origin/main`, and each deploy job applies migrations before `wrangler deploy`.
2. From the repo root, run the same plan commands CI uses. They should succeed without a Cloudflare login:

```text
pnpm exec wrangler deploy --dry-run --outdir /tmp/pixiv-lingo-worker-staging --config worker/wrangler.toml --env staging
pnpm exec wrangler deploy --dry-run --outdir /tmp/pixiv-lingo-worker-production --config worker/wrangler.toml --env production
pnpm exec wrangler d1 migrations apply pixiv-lingo-production --local --env production --persist-to /tmp/pixiv-lingo-d1 --config worker/wrangler.toml
```

3. Optional: `pnpm build`, load `.output/chrome-mv3` unpacked, and confirm the popup and artwork overlay still behave as in step 28. This step does not change the extension.
4. After you open the pull request, confirm the GitHub Actions run shows `check` and then `plan`. Confirm `deploy-staging` and `deploy-production` are skipped. Confirm the `plan` log has no Cloudflare token and does not deploy.
5. After this branch is merged to `main`, confirm `deploy-staging` applies migrations and then deploys. `GET /health` on `https://pixiv-lingo-api-staging.<account>.workers.dev` should return `{"ok":true}`.
6. After merge, push a tag that does not match `package.json`, for example `v9.9.9`, on a commit that is on `main`. Confirm `deploy-production` fails at the verify step and does not migrate or deploy. Delete that tag afterwards.
7. Push `v0.1.0` (or `v` plus the current `package.json` version) on a commit that is on `main`. Confirm the `production` environment waits for a reviewer. After approval, confirm migrations run, then the production Worker deploys. `GET /health` on `https://pixiv-lingo-api.<account>.workers.dev` should return `{"ok":true}`.

## Validate in Firefox

1. Optional: `pnpm build:firefox`, open `about:debugging#/runtime/this-firefox`, and load `.output/firefox-mv2/manifest.json`.
2. Confirm the same step 28 behavior. This step does not change the Firefox build.
3. Firefox may warn that the add-on has no extension id, and the production build logs a data-collection warning. Temporary loading should still succeed.

## Pixiv URLs

Not applicable. This step does not touch Pixiv. The workflow does not call Pixiv.

## Expected results

- Pull requests run `check` and `plan`. They do not deploy, and they do not receive Cloudflare secrets.
- A push to `main` deploys staging after CI. A branch push does not.
- A matching `v*` tag on `main` waits for the `production` reviewer, then migrates and deploys production.
- A mismatched tag fails before any production migrate or deploy.
- `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`, and `pnpm build:firefox` exit 0.
- The built extension is unchanged from step 28.

## Recovery

D1 migrations only run forward. A Worker rollback does not change D1.

1. Restore the D1 database with Time Travel (`wrangler d1 time-travel restore`) to a bookmark from before the bad migration.
2. Redeploy the previous Worker version with `wrangler rollback`, or check out the previous tag and run the same migrate-then-deploy commands by hand if Time Travel restored a schema that matches that Worker.
3. Confirm `GET /health` on the affected origin.

The restore window is 7 days on Workers Free and 30 days on Workers Paid. See [ADR 0013](../adr/0013-deploy-environments.md).

## Known limitations

- GitHub environments, the Cloudflare token, and the first real staging or production deploy are operator setup. This branch does not create them.
- Store upload is step 37. A custom API domain stays a follow-up.
- There is no post-deploy health-check job, and production does not yet require that staging already deployed the same commit. Those are roadmap follow-ups.
- The `plan` job applies migrations to an empty local D1. It does not list pending remote migrations.
