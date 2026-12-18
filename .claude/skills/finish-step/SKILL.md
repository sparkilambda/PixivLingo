---
name: finish-step
description: >-
  Closes a PixivLingo roadmap step by running checks, writing the validation
  guide, and drafting the PR description. Use when the user says the step is
  done, asks to finish a step, or asks for the validation guide before merge.
---

# Finish a roadmap step

The agent never merges. After the PR description, stop.

## Procedure

1. Run, from step 01 onward: `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`, `pnpm build:firefox`. If a script does not exist yet, say so. Do not skip a script that exists. Fix failures before continuing. `pnpm e2e` too when the step added or changed e2e coverage.
2. Copy `docs/steps/TEMPLATE.md` to `docs/steps/NN-slug.md`. Fill every section. Chrome loads unpacked from `.output/chrome-mv3`. Firefox loads from `about:debugging` using `.output/firefox-mv2`, unless step 01 recorded a different Firefox output path. List real Pixiv URLs when the step touches the page. Write **Not applicable** only when that browser or URL genuinely cannot be exercised yet.
3. Set this step's status in `docs/ROADMAP.md` to **Ready for review**. Do not mark it **Done**, and do not start the next step.
4. Commit the guide and the roadmap update (`docs:`). Include the active harness's attribution trailer once, as required by `docs/WORKFLOW.md`.
5. Reply with a PR body in the shape of `.github/pull_request_template.md`: Summary, Commits, How to validate (the steps from the guide), Risks.
6. Stop. Do not merge, rebase onto `main`, or push unless the user asks to push.

## Example close

```markdown
## How to validate

1. `pnpm build` and load `.output/chrome-mv3` unpacked.
2. Open the popup and set Study. Reload a fixture artwork. Hover does not reveal English.
3. `pnpm build:firefox` and load the Firefox output via about:debugging. Repeat.
```
