# Workflow

PixivLingo is built one roadmap step at a time. [docs/ROADMAP.md](ROADMAP.md) is the list of steps. This file is the rule set for every step after bootstrap.

## 1. One branch per step

- Branch name is `step/NN-slug`, taken from the roadmap row.
- Create it from an up-to-date `main`.
- Never commit directly to `main`. Step 00 (this bootstrap) is the only exception, and it is already done.
- Do not start a step until every earlier step is **Done** (the user validated and merged it).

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
4. Give the user a PR description that contains the validation guide.
5. Stop. The agent does not merge. The user validates, then merges into `main`, then sets the row to **Done**.

## 7. Security and compliance

- Request the smallest permissions that the step needs.
- No secrets, cookies, or tokens in the repo.
- Do not re-host Pixiv images. Regions are normalized coordinates plus translation text.
- Treat Pixiv's terms as a constraint on anything that copies, scrapes, or redistributes their content. Automated traffic to Pixiv is out of bounds.
- Host access beyond `https://*.pixiv.net/*` and `https://i.pximg.net/*` needs an ADR.

## Status words

| Status           | Meaning                                          |
| ---------------- | ------------------------------------------------ |
| Planned          | Not started                                      |
| Next             | The step to start after the previous one is Done |
| Ready for review | Branch is ready; user validates before merge     |
| Done             | User merged it to `main`                         |
| Future           | Not scheduled; do not start                      |
