# Step 00: Bootstrap

- Branch: committed on `main` (the only step that lands there directly)
- Status: Ready for review

## What changed

- Git repository on `main` with a `.gitignore` for Node, WXT output (`.output/`, `.wxt/`), and env files.
- `AGENTS.md` is the shared source of truth. `CLAUDE.md` imports it.
- Cursor rules in `.cursor/rules/`. Claude Code and Cursor share `.claude/skills/` through a `.cursor/skills` symlink.
- `.claude/settings.json` allowlists project check commands and local git inspection, add, and commit.
- Roadmap, workflow, architecture, ADR template, step template, and the GitHub pull request template.

No extension code and no `package.json` in this step.

## Prerequisites

- Git.
- No browser build. Chrome, Firefox, and Pixiv are not part of this step.

## Validate in Chrome

Not applicable. The extension scaffold is step 01.

## Validate in Firefox

Not applicable. The extension scaffold is step 01.

## Pixiv URLs

Not applicable. This step does not touch Pixiv.

## Expected results

From the repo root:

1. `git log --oneline` shows `docs: add agent harness, roadmap and workflow rules` and then `chore: init repo` on `main`.
2. `git status` is clean.
3. `AGENTS.md` mentions Translation, Study, and Disabled. `CLAUDE.md` is the line `@AGENTS.md`.
4. These files exist: `.cursor/rules/00-workflow.mdc`, `10-extension.mdc`, `20-pixiv-dom.mdc`, `30-testing.mdc`, `.claude/settings.json`, `.claude/skills/start-step/SKILL.md`, `.claude/skills/finish-step/SKILL.md`, `.claude/skills/write-adr/SKILL.md`, `docs/ROADMAP.md`, `docs/WORKFLOW.md`, `docs/ARCHITECTURE.md`, `docs/adr/0000-template.md`, `docs/steps/TEMPLATE.md`, `.github/pull_request_template.md`.
5. `test -L .cursor/skills` succeeds, and `readlink .cursor/skills` prints `../.claude/skills`.
6. `git ls-files '*.ts' '*.tsx' '*.json' ':!.claude/settings.json'` prints nothing. The only tracked JSON file is `.claude/settings.json`. There is no `package.json`.

## Known limitations

- `pnpm` scripts do not exist yet. That is step 01.
- There is no git remote, so CI cannot run until one is added.
- The backend is undecided on purpose. Step 08 is the decision, and it needs your explicit choice.
