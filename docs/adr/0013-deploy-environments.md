# ADR 0013: Deploy environments and build channels

- Status: Accepted
- Date: 2026-12-26

## Context

Step 09 put the Worker in `worker/`. [worker/wrangler.toml](../../worker/wrangler.toml) already names three Wrangler environments: the top-level `pixiv-lingo-api-dev` (local D1 only), `staging` (`pixiv-lingo-api-staging`, D1 `pixiv-lingo-staging`), and `production` (`pixiv-lingo-api`, D1 `pixiv-lingo-production`). Each deployed environment has an hourly cron. Staging is deployed by hand, with the commands in [docs/steps/24-test-builds.md](../steps/24-test-builds.md). Production has never been deployed by CI. [.github/workflows/ci.yml](../../.github/workflows/ci.yml) only lints, typechecks, tests, and builds. It reads the public origin from the repository variable `WXT_API_BASE_URL`.

[ADR 0012](0012-test-distribution.md) pointed beta tester builds at the staging Worker, and rejected "test against the production Worker". That record is still **Proposed**. This step revisits that one choice, because it decides whether staging data must later be copied to production. After this acceptance, the staging bullet in ADR 0012 is superseded.

Step 28 of [docs/ROADMAP.md](../ROADMAP.md) is an ADR only, like steps 08 and 13. It adds no application code, SDK, account, token, or permission. Step 29 implements the chosen triggers. Step 38 uploads store packages according to the same decision. Step 39 builds public packages against the production Worker.

On 2026-12-26, while planning this step, the user asked for a recommendation and left the choice open. On 2026-12-26, during the step 28 review, the user accepted that recommendation. That choice is recorded in **Decision**. Step 29 may start after this acceptance. This record still adds no application code, SDK, account, token, or permission.

Figures below were read from the linked vendor pages on 2026-12-26. Limits and plan rules change; re-check the source before relying on a number.

## Requirements

The record must answer these questions.

1. **Staging trigger.** What deploys the staging Worker and runs its D1 migrations.
2. **Production trigger.** What deploys the production Worker and runs its D1 migrations, and what gate protects that deploy.
3. **Channel mapping.** Which Worker each build talks to: dev (`pnpm dev`, `dev:mock`), beta (`build:beta`, `zip:beta`), public (`build`, `zip`, and the step 39 store launch), and CI builds.
4. **Beta on production or not.** Whether beta testers use production from the start. That choice decides the fate of the follow-up "Migrate staging data to production".
5. **Ordering and compatibility.** Migrations run before the deploy. Migrations stay backward compatible, because store review and manual Firefox reinstalls lag behind, and the previous Worker runs briefly against the new schema. Destructive changes use expand, then contract. D1 migrations only run forward, so recovery is D1 Time Travel restore plus redeploying the previous Worker version.
6. **Step 38 trigger.** What triggers the store upload, so step 38 has a decision to follow.

Out of scope: workflow YAML, Cloudflare tokens, and GitHub secrets (step 29); store upload (step 38); a custom API domain (stays a follow-up); any code change.

## Decision

The user accepted this choice on 2026-12-26, in the step 28 review:

- **Staging** deploys on every push to `main`, after CI passes. A manual re-run (`workflow_dispatch`) is allowed from `main` only. Branches never deploy to staging. A branch migration cannot be undone by Git, and it would leave staging's schema ahead of `main`.
- **Production** deploys on a `v*` tag pushed on a commit that is on `main`, and only through a protected `production` GitHub environment that needs a reviewer. The tag must equal the `package.json` version, so a Worker release is tied to an extension version. The same tag later triggers the step 38 store upload, after the Worker deploy succeeds.
- **Channels.**
  - Dev uses the local Worker (`http://localhost:8787`) or mock. A dev build never talks to production. Pointing a dev build at staging by hand is allowed for a pre-release check.
  - Beta uses production.
  - Public uses production.
  - CI `vars.WXT_API_BASE_URL` stays the production origin.
- **Beta testers use production from the start.** Staging stays an operator-only pre-release check, with throwaway data.

[docs/WORKFLOW.md](../WORKFLOW.md) records these triggers and channels. Step 29 implements them.

## Options

### Staging trigger

| Option                                 | Why it might fit                                                               | Why it might not                                                                                            |
| -------------------------------------- | ------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------- |
| Every push to `main`, after CI         | Staging always matches `main`. A bad merge is visible before a production tag. | Every merge migrates staging. A failed migration still needs an operator.                                   |
| Manual `workflow_dispatch`             | An operator chooses when staging moves.                                        | Staging drifts from `main`. Easy to forget before a production tag.                                         |
| Pushes to a dedicated `staging` branch | Staging can hold work that is not on `main`.                                   | Two long-lived branches. Migrations on that branch can leave staging ahead of `main`.                       |
| Per-PR preview deploys                 | Each pull request gets its own Worker.                                         | D1 has no per-PR database without extra setup. A preview migration cannot be undone. Extra Cloudflare cost. |

### Production trigger

Each option is judged with and without a protected `production` GitHub environment that requires a reviewer.

| Option                                      | Why it might fit                                                                      | Why it might not                                                                                            |
| ------------------------------------------- | ------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| Manual `workflow_dispatch` from `main`      | An operator starts the deploy. Easy to gate with the environment.                     | No version marker. Easy to deploy a commit that was never tagged or released.                               |
| A pushed `v*` tag, gated by the environment | The tag names the release. It can equal `package.json`. Step 38 can use the same tag. | A tag can be pushed on a commit that is not on `main` unless the workflow checks.                           |
| A published GitHub Release                  | The release notes and the deploy share one event.                                     | A Release is a second object to create. The tag already names the version.                                  |
| Every push to `main`                        | Production always matches `main`.                                                     | A merge deploys to users with no extra gate. Store review still lags, so the Worker would lead the clients. |

A protected environment without a required reviewer is only a named secret scope. On a public repository, required reviewers are available on every current GitHub plan. If the repository is later made private, those reviewers are ignored unless the account is on GitHub Enterprise.

### Beta target

| Option                                                    | Why it might fit                                                                                                    | Why it might not                                                                                                           |
| --------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| Staging, as in ADR 0012                                   | Tester traffic and a bad submission stay off production D1.                                                         | Tester translations live on staging. Launch needs a copy, or that work is lost.                                            |
| Production from the start, staging as a pre-release check | Tester translations are kept. Testers see the same data as a later public build. The copy follow-up can be dropped. | A tester bug or a bad submission lands in production D1. Moderation, the approval gate, and Time Travel have to be enough. |

## Consequences

- Step 29 adds a GitHub Actions workflow that applies D1 migrations and then deploys the Worker, following these triggers. Pull requests get a dry-run or plan job that does not deploy. The Cloudflare token lives in GitHub secrets. Production goes through the protected environment.
- Staging deploys on every merge to `main`. Production deploys only on a matching `v*` tag, after a reviewer approves.
- Beta and public packages compile `WXT_API_BASE_URL` to the production origin. Dev stays on localhost or mock. CI keeps using the production origin in `vars.WXT_API_BASE_URL`.
- [ADR 0012](0012-test-distribution.md) carries a supersede note on the staging bullet. The rest of that record (private Chrome listing, Firefox unlisted `.xpi`, gecko ids) stays.
- [docs/ARCHITECTURE.md](../ARCHITECTURE.md), [docs/STORE.md](../STORE.md), [docs/PRIVACY.md](../PRIVACY.md), and the comment in `.env.example` say that tester builds talk to the production Worker.
- The roadmap follow-up "Migrate staging data to production" is dropped. Staging data is throwaway.
- Staging becomes an operator-only environment. Testers never install a build that talks to it.
- Migrations stay backward compatible. A later contract migration may drop a column only after every supported client has stopped using it.
- Recovery from a bad production migration is a D1 Time Travel restore (7 days on Workers Free, 30 days on Workers Paid) plus `wrangler rollback` of the Worker. A Worker rollback does not change D1, so the schema must still match the restored Worker.
- Step 38 uploads store packages on the same `v*` tag, after the production Worker deploy succeeds.

## Addendum (2026-12-31, Popyomi rebrand)

Step 37 renamed the Workers and D1 databases. The context above still names the identifiers that existed when this record was accepted.

- Workers: `popyomi-api-dev` (local), `popyomi-api-staging`, and `popyomi-api`.
- D1 databases: `popyomi-local`, `popyomi-staging`, and `popyomi-production`.
- No beta had shipped, so the old databases were not copied. New empty databases are created, migrations run from scratch, and the old Workers and databases are deleted after the cutover.
- Deploy triggers and channel mapping are unchanged. `vars.WXT_API_BASE_URL` becomes the `popyomi-api` origin.

## Alternatives rejected

- Manual staging deploys were rejected because staging would drift from `main`, and a production tag would then be the first time a migration ran on a deployed database that matched `main`.
- A dedicated `staging` branch was rejected because two long-lived branches make migration order harder, and a branch migration can leave staging ahead of `main`.
- Per-PR preview deploys were rejected because D1 has no cheap per-PR database, and a preview migration cannot be undone.
- Manual `workflow_dispatch` for production was rejected because it leaves no version marker that step 38 can share.
- A published GitHub Release was rejected because the tag already names the version. A Release can still be created by hand for notes.
- Continuous production deploys on every push to `main` were rejected because a merge would reach users with no extra gate, and store review still lags behind the Worker.
- A protected environment without a required reviewer was rejected because it would not stop an unreviewed production deploy.
- Keeping beta on staging was rejected because tester translations are real content, staging already catches a bad deploy before the tag, and the later copy is extra work this project does not need.

## Sources

Read 2026-12-26:

- [D1 Time Travel and backups](https://developers.cloudflare.com/d1/reference/time-travel/) — restore window is 7 days on Workers Free and 30 days on Workers Paid; restore overwrites the database in place.
- [D1 limits](https://developers.cloudflare.com/d1/platform/limits/) — Time Travel duration and the restore-rate cap.
- [D1 migrations](https://developers.cloudflare.com/d1/reference/migrations/) — apply remaining migrations; the `d1_migrations` bookkeeping table.
- [Wrangler D1 commands](https://developers.cloudflare.com/workers/wrangler/commands/d1/) — `d1 migrations apply --remote`; CI skips the confirmation prompt; a failed migration is rolled back and earlier successful migrations stay applied. `--env` selects the Wrangler environment.
- [Wrangler deploy](https://developers.cloudflare.com/workers/wrangler/commands/workers/) — `--env` and `--dry-run`.
- [Worker rollbacks](https://developers.cloudflare.com/workers/configuration/versions-and-deployments/rollbacks/) — a rollback does not change connected D1 resources; the older Worker can error if the schema changed.
- [Workers Builds](https://developers.cloudflare.com/workers/ci-cd/builds/) — Cloudflare's Git integration deploys on push. This project already uses GitHub Actions, so step 29 stays on that path.
- [GitHub deployments and environments](https://docs.github.com/en/actions/reference/workflows-and-actions/deployments-and-environments) — required reviewers, deployment branches and tags. On Free, Pro, or Team, required reviewers are only available for public repositories.
- [Managing environments](https://docs.github.com/en/actions/how-tos/deploy/configure-and-manage-deployments/manage-environments) — environments on public repositories for all current plans.
