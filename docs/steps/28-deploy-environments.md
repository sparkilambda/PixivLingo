# Step 28: Deploy environments decision

- Branch: `step/28-deploy-environments`
- Status: Ready for review

## What changed

- [ADR 0013](../adr/0013-deploy-environments.md) is **Accepted**. Staging deploys on every push to `main` after CI. Production deploys on a `v*` tag that matches `package.json`, through a protected GitHub environment. Dev builds talk to the local Worker or mock. Beta and public builds talk to the production Worker. Testers use production from the start.
- [ADR 0012](../adr/0012-test-distribution.md) carries a supersede note: the staging target for tester builds is superseded by ADR 0013 (2026-12-26). The rest of that record stays as history.
- [docs/WORKFLOW.md](../WORKFLOW.md) records the chosen triggers, channels, and migration rules.
- [ARCHITECTURE.md](../ARCHITECTURE.md), [STORE.md](../STORE.md), [PRIVACY.md](../PRIVACY.md), and the comment in `.env.example` say tester builds talk to the production Worker.
- The roadmap follow-up about copying staging data to production is dropped. Staging data is throwaway.
- No application code, SDK, account, token, workflow, or permission was added. A beta package still compiles whatever origin is in `WXT_API_BASE_URL`. Point that value at the production origin when you build a tester package.

## Prerequisites

- None. This step is a document review. No vendor account, token, or domain is required.
- Optional: the vendor pages linked in the ADR, if you want to re-check a limit or a GitHub plan rule. Figures were read on 2026-12-26.
- Production builds, only to confirm the extension is unchanged: `pnpm build` (`.output/chrome-mv3`) and `pnpm build:firefox` (`.output/firefox-mv2`). Copy `.env.example` to `.env` and set `WXT_API_BASE_URL` if those commands need it. This step does not call the Worker.

## Validate in Chrome

1. Read [ADR 0013](../adr/0013-deploy-environments.md). Confirm **Status** is **Accepted**, and that **Decision** names the staging trigger, the production tag and protected environment, the channel mapping, and beta on production from the start.
2. Confirm the options tables still cover staging triggers (push to `main`, manual dispatch, a `staging` branch, per-PR previews), production triggers (manual dispatch, `v*` tag, GitHub Release, every push to `main`), and the beta target (staging, or production from the start).
3. Read [ADR 0012](../adr/0012-test-distribution.md). Confirm the Status block and the tester-Worker bullet both say the staging target is superseded by ADR 0013 (2026-12-26).
4. Read [WORKFLOW.md](../WORKFLOW.md). Confirm section 8 lists the same triggers, channels, and migration rules, and that it no longer says they are proposed.
5. Read [PRIVACY.md](../PRIVACY.md), [STORE.md](../STORE.md), [ARCHITECTURE.md](../ARCHITECTURE.md), and `.env.example`. Confirm they say tester builds talk to the production Worker.
6. Read [ROADMAP.md](../ROADMAP.md). Confirm this step is **Ready for review**, links ADR 0013, records the 2026-12-26 acceptance, and that step 29 stays **Planned**. Confirm the staging-data follow-up is gone.
7. Optional: `pnpm build`, load `.output/chrome-mv3` unpacked, and confirm the popup and artwork overlay still behave as in step 27. The manifest should still request only `storage` plus the Worker host when `WXT_API_BASE_URL` is set.

## Validate in Firefox

1. Optional: `pnpm build:firefox`, open `about:debugging#/runtime/this-firefox`, and load `.output/firefox-mv2/manifest.json`.
2. Confirm the same step 27 behavior. This step does not change the Firefox build.
3. Firefox may warn that the add-on has no extension id, and the production build logs a data-collection warning. Temporary loading should still succeed.

## Pixiv URLs

Not applicable. This step does not touch Pixiv.

## Expected results

- ADR 0013 is **Accepted** and records the user's choice.
- ADR 0012 carries the supersede note.
- WORKFLOW.md section 8 matches that choice.
- Tester docs name the production Worker.
- The roadmap row for step 28 is **Ready for review**. Step 29 stays **Planned**.
- `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`, and `pnpm build:firefox` exit 0.
- The built extension is unchanged from step 27.
- Staging is still deployed by hand. CI still does not deploy the Worker.

## Known limitations

- No GitHub Actions deploy workflow, Cloudflare token, or protected environment. That is step 29.
- Store upload is step 37. A custom API domain stays a follow-up.
- Historical step guides, including step 24, still describe the staging target that those steps shipped. New tester builds should use the production origin.
- Vendor figures are estimates from published docs. They are not invoices.
