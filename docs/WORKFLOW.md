# Workflow

Popyomi is built one roadmap step at a time. [docs/ROADMAP.md](ROADMAP.md) is the list of steps. This file is the rule set for every step after bootstrap.

## 1. One branch per step

- Branch name is `step/NN-slug`, taken from the roadmap row.
- Create it from an up-to-date `main`.
- Never commit directly to `main`. Step 00 (this bootstrap) is the only exception, and it is already done.
- Do not start a step until every earlier step is **Done** and merged to `main`.

## 2. Small, working commits

- Conventional Commits: `feat:`, `fix:`, `test:`, `docs:`, `chore:`, `refactor:`.
- One logical change per commit. Subject in the imperative, under 72 characters.
- Every agent commit keeps the human as the Git author and includes that agent's attribution trailer. Cursor and Grok Build use the trailer in `.cursor/rules/00-workflow.mdc`. Claude Code uses the trailer in `CLAUDE.md`. Pass it with `git commit --trailer` when the tool does not add it. Do not add a second copy. After the commit, `git log -1 --format=%B` must show that harness's trailer once.

- From step 01 onward, every commit leaves `pnpm lint && pnpm typecheck && pnpm test` passing, and both `pnpm build` and `pnpm build:firefox` still succeed.
- Before those scripts exist, do not invent a green check. Say that the scripts are not in the repo yet.

## 3. Scope

- Implement only the current row's scope and acceptance criteria.
- If you notice missing work, add a bullet under **Follow-ups** in `docs/ROADMAP.md`. Do not build it in this branch.
- Do not pull a later step forward because it would be convenient.

## 4. Tests

- Unit-test logic: URL parsing, overlay geometry, tokenization, distractor choice, and ranking.
- End-to-end tests use saved HTML fixtures. Playwright must not open live `pixiv.net`, and CI must not either.
- Do not commit image bytes. Fixtures are markup and JSON.

## 5. Decisions

- A new dependency category, permission, storage mechanism, or backend needs an ADR in `docs/adr/`, written with the `write-adr` skill.
- Choosing the database, cloud, or auth provider requires an explicit decision from the user. Step 08 is only the comparison and the decision record. No backend code before that decision is accepted.

## 6. Finishing a step

Use the `finish-step` skill:

1. Run lint, typecheck, unit tests, and both browser builds (and e2e when the step has any).
2. Write `docs/steps/NN-slug.md` from [docs/steps/TEMPLATE.md](steps/TEMPLATE.md). Include what changed, prerequisites, Chrome steps (load unpacked from `.output/chrome-mv3`), Firefox steps (`about:debugging`, load `.output/firefox-mv2`), Pixiv URLs worth trying, expected results, and known limitations.
3. Set the roadmap row to **Ready for review**.
4. Give the user the validation guide and stop. Do not open the pull request yet.
5. The user reviews locally and may ask for changes. The row stays **Ready for review** during that review.
6. When the user asks to create the pull request, set the roadmap row and the step guide to **Done**, commit that change, then open the pull request.
7. A further review happens on GitHub. Changes requested there are committed on the same branch while the row stays **Done**.
8. The user merges the pull request on GitHub. The agent does not merge.

## 7. Security and compliance

- Request the smallest permissions that the step needs.
- No secrets, cookies, or tokens in the repo.
- No personal data or machine-specific paths in the repo. Use repo-relative paths and placeholders such as `you@example.com`. Do not commit real names, personal emails, tester emails, IP addresses, account or session ids, absolute paths that include a local username, or SSH host aliases. The public GitHub handle in existing repository URLs and gecko ids is allowed.
- Do not re-host Pixiv images. Regions are normalized coordinates plus translation text.
- Treat Pixiv's terms as a constraint on anything that copies, scrapes, or redistributes their content. Automated traffic to Pixiv is out of bounds.
- Host access beyond `https://*.pixiv.net/*` and `https://i.pximg.net/*` needs an ADR.

## 8. Deploy environments

These triggers and channels are chosen in [ADR 0013](adr/0013-deploy-environments.md). The `plan`, `deploy-staging`, and `deploy-production` jobs in [`.github/workflows/ci.yml`](../.github/workflows/ci.yml) implement them. The manual commands in [docs/steps/24-test-builds.md](steps/24-test-builds.md) stay as an operator fallback.

- Staging deploys on every push to `main`, after CI passes. A manual re-run is allowed from `main` only. Branches never deploy to staging.
- Production deploys on a `v*` tag pushed on a commit that is on `main`. The tag must equal the `package.json` version. The deploy goes through a protected `production` GitHub environment that needs a reviewer.
- Migrations always run before the Worker deploy.
- Migrations stay backward compatible. Old extension versions keep calling the Worker, because store review and manual Firefox reinstalls lag behind. The previous Worker also runs briefly against the new schema. Destructive changes use expand, then contract.
- Step 44 is the last step allowed to wipe and recreate the D1 databases. After step 44, every migration must keep existing data.
- D1 migrations only run forward. Recovery is a D1 Time Travel restore plus redeploying the previous Worker version. A Worker rollback does not change D1.
- Dev builds (`pnpm dev`, `dev:mock`) talk to the local Worker or mock. They never talk to production. Pointing a dev build at staging by hand is allowed for a pre-release check.
- Beta builds (`build:beta`, `zip:beta`) and public builds (`build`, `zip`, and the step 46 store launch) talk to the production Worker.
- CI `vars.WXT_API_BASE_URL` stays the production origin.
- Step 45 uploads store packages on the same `v*` tag, after the production Worker deploy succeeds.

## Status words

| Status           | Meaning                                                         |
| ---------------- | --------------------------------------------------------------- |
| Planned          | Not started                                                     |
| Next             | The step to start after the previous one is Done                |
| Ready for review | Work is ready; user reviews and may ask for changes             |
| Done             | User asked for the pull request; GitHub review and merge follow |
| Future           | Not scheduled; do not start                                     |
