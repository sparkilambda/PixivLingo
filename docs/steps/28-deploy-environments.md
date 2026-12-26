# Step 28: Deploy environments decision

- Branch: `step/28-deploy-environments`
- Status: Ready for review

## What changed

- [ADR 0013](../adr/0013-deploy-environments.md) compares deploy triggers for the staging and production Workers, the Worker each build channel talks to, and whether beta testers use production from the start. Status is **Proposed**. The recommendation is: staging deploys on every push to `main` after CI; production deploys on a `v*` tag that matches `package.json`, through a protected GitHub environment; beta and public builds talk to production; testers use production from the start.
- [docs/WORKFLOW.md](../WORKFLOW.md) records those proposed triggers, channels, and migration rules. They are not in force until ADR 0013 is **Accepted**.
- [ROADMAP.md](../ROADMAP.md) links the ADR from this step.
- No application code, SDK, account, token, workflow, or permission was added. Beta packages still compile whatever origin is in `WXT_API_BASE_URL`. [ADR 0012](../adr/0012-test-distribution.md), [ARCHITECTURE.md](../ARCHITECTURE.md), [STORE.md](../STORE.md), [PRIVACY.md](../PRIVACY.md), and `.env.example` still say tester builds talk to staging, until this ADR is accepted.

## Prerequisites

- None. This step is a document review. No vendor account, token, or domain is required.
- Optional: the vendor pages linked in the ADR, if you want to re-check a limit or a GitHub plan rule. Figures were read on 2026-12-26.
- Production builds, only to confirm the extension is unchanged: `pnpm build` (`.output/chrome-mv3`) and `pnpm build:firefox` (`.output/firefox-mv2`). Copy `.env.example` to `.env` and set `WXT_API_BASE_URL` if those commands need it. This step does not call the Worker.

## Validate in Chrome

1. Read [ADR 0013](../adr/0013-deploy-environments.md). Confirm **Status** is **Proposed**, and that **Decision** is marked as a recommendation pending your choice.
2. Confirm the options tables cover staging triggers (push to `main`, manual dispatch, a `staging` branch, per-PR previews), production triggers (manual dispatch, `v*` tag, GitHub Release, every push to `main`), and the beta target (staging, or production from the start).
3. Confirm the recommendation answers all six requirements: staging trigger, production trigger and gate, channel mapping, beta on production, migration order and compatibility, and the step 37 tag.
4. Read [WORKFLOW.md](../WORKFLOW.md). Confirm section 8 lists the same proposed triggers, channels, and migration rules, and that it says they are not in force until ADR 0013 is **Accepted**.
5. Read [ROADMAP.md](../ROADMAP.md). Confirm this step is **Ready for review**, links ADR 0013, and that step 29 stays **Planned**.
6. Optional: `pnpm build`, load `.output/chrome-mv3` unpacked, and confirm the popup and artwork overlay still behave as in step 27. The manifest should still request only `storage` plus the Worker host when `WXT_API_BASE_URL` is set.

## Validate in Firefox

1. Optional: `pnpm build:firefox`, open `about:debugging#/runtime/this-firefox`, and load `.output/firefox-mv2/manifest.json`.
2. Confirm the same step 27 behavior. This step does not change the Firefox build.
3. Firefox may warn that the add-on has no extension id, and the production build logs a data-collection warning. Temporary loading should still succeed.

## Pixiv URLs

Not applicable. This step does not touch Pixiv.

## Expected results

- ADR 0013 is **Proposed** and records a recommendation. It does not mark itself **Accepted**.
- WORKFLOW.md section 8 matches that recommendation and says it is proposed.
- The roadmap row for step 28 is **Ready for review**. Step 29 stays **Planned**.
- `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`, and `pnpm build:firefox` exit 0.
- The built extension is unchanged from step 27.
- Staging is still deployed by hand. CI still does not deploy the Worker.

## Known limitations

- The recommendation is not in force until you accept it. If you choose differently, Decision and WORKFLOW.md are rewritten to match. Step 29 does not start before that acceptance.
- If you accept beta on production, a later review commit adds the ADR 0012 supersede note, updates ARCHITECTURE.md, STORE.md, PRIVACY.md, and `.env.example`, and drops the staging-data follow-up. Those files still describe the step 24 staging target until then.
- No GitHub Actions deploy workflow, Cloudflare token, or protected environment. That is step 29.
- Store upload is step 37. A custom API domain stays a follow-up.
- Vendor figures are estimates from published docs. They are not invoices.
