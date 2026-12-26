# Step 27: README and license

- Branch: `step/27-readme-license`
- Status: Ready for review

## What changed

- [README.md](../../README.md) is the public front page. It starts with what the extension does, how testers install it, and how to use it, then covers contributing, checks, and the project layout.
- The project is licensed under AGPL-3.0-or-later. [LICENSE](../../LICENSE) is the GNU Affero General Public License version 3 text. `package.json` has `"license": "AGPL-3.0-or-later"`. `LICENSE` is ignored by Prettier so the license text stays verbatim.
- Firefox source zips already included ordinary project files. They now also contain `README.md` and `LICENSE`. `wxt.config.ts` keeps `coverage/`, `playwright-report/`, `test-results/`, and `blob-report/` out of that zip.
- Agents have written rules against committing personal data and machine-specific paths: [AGENTS.md](../../AGENTS.md), [docs/WORKFLOW.md](../WORKFLOW.md), `.cursor/rules/40-privacy-hygiene.mdc`, the finish-step skill, and the pull request template.
- [docs/STORE.md](../STORE.md) names the AMO license and notes that the source zip includes `README.md` and `LICENSE`.

## Prerequisites

- Node 24 and pnpm 12. From the repo root: `pnpm install`.
- Current Chrome or Chromium, and Firefox.
- Copy `.env.example` to `.env` and set `WXT_API_BASE_URL`. Production and beta builds need that value. This step does not call the Worker.
- Production builds: `pnpm build` (`.output/chrome-mv3`) and `pnpm build:firefox` (`.output/firefox-mv2`).
- A Markdown preview, or the GitHub file view, for `README.md`.
- No Pixiv account is required.

## Validate in Chrome

1. Open `README.md`. Confirm the first sections are for people using the extension: what it does, install, using PixivLingo, privacy, and feedback. Contributing comes after that.
2. Confirm the README links to `docs/PRIVACY.md`, `docs/WORKFLOW.md`, `docs/ROADMAP.md`, `docs/ARCHITECTURE.md`, `docs/STYLEGUIDE.md`, `docs/adr/`, and `AGENTS.md`.
3. Open `LICENSE` and confirm it is the GNU Affero General Public License, Version 3, 19 November 2007.
4. Confirm `package.json` has `"license": "AGPL-3.0-or-later"`.
5. `pnpm build` and load `.output/chrome-mv3` unpacked. The popup should still open. This step does not change extension behavior.
6. Optional: `pnpm zip:beta:firefox`, then `unzip -l .output/pixiv-lingo-0.1.0-sources.zip`. The listing should include `README.md` and `LICENSE`, and should not include `test-results/`, `playwright-report/`, `blob-report/`, `coverage/`, or `.env`.

## Validate in Firefox

1. `pnpm build:firefox`.
2. Open `about:debugging#/runtime/this-firefox`.
3. Choose **Load Temporary Add-on** and select `.output/firefox-mv2/manifest.json`.
4. Confirm the add-on loads and the popup still opens. Repeat the README and LICENSE checks if you have not already.
5. Firefox may warn that the add-on has no extension id, and the production build logs a data-collection warning. Temporary loading should still succeed.

## Pixiv URLs

Not applicable. This step does not change the page.

## Expected results

- The repository has a human-facing `README.md` and an AGPL-3.0 `LICENSE`.
- Firefox source zips include `README.md` and `LICENSE`.
- `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`, and `pnpm build:firefox` exit 0.
- A scan of the branch diff finds no real home-directory paths, personal emails, or other personal data. The new guardrail files mention `/home/<user>/` and similar placeholders on purpose.

## Known limitations

- Public Chrome and Firefox store listings are still later steps. The README tells testers how to install the current beta packages.
- There is no automated CI scan for personal data or machine-specific paths. That is a follow-up if the written rules prove insufficient.
- A Source code link in the popup or on the Worker, and a license for user-submitted translations, are follow-ups.
- The step 24 guide still uses a real staging Worker host as a historical example. New docs should use a placeholder.
