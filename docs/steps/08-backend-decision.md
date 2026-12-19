# Step 08: Backend decision

- Branch: `step/08-backend-decision`
- Status: Ready for review

## What changed

- [ADR 0004](../adr/0004-backend-and-sign-in.md) compares backends and sign-in methods for steps 09–12. It covers Supabase, Firebase, Cloudflare Workers with D1, DigitalOcean, PocketBase on Hetzner, and Neon behind a Worker.
- The ADR records requirements, a cost estimate at three scales, and a recommendation. **Decision** stays "Undecided". Status stays **Proposed**.
- [ROADMAP.md](../ROADMAP.md) and [ARCHITECTURE.md](../ARCHITECTURE.md) link the ADR. No application code, SDK, account, or permission was added.

## Prerequisites

- None. This step is a document review. No vendor account is required.
- Optional: the pricing pages linked in the ADR, if you want to re-check a figure. Prices were read on 2026-12-19.
- Production builds, only to confirm the extension is unchanged: `pnpm build` (`.output/chrome-mv3`) and `pnpm build:firefox` (`.output/firefox-mv2`).

## Validate in Chrome

1. Read [ADR 0004](../adr/0004-backend-and-sign-in.md). Confirm **Status** is **Proposed** and **Decision** is undecided.
2. Check that the options include at least Supabase, Firebase, and Cloudflare Workers with D1, and that sign-in is compared for Chrome and Firefox.
3. Spot-check two or three cost figures against the linked pricing pages. Note any number that no longer matches.
4. Optional: `pnpm build`, load `.output/chrome-mv3` unpacked, and confirm the popup and artwork overlay still behave as in step 07. The manifest should still request only `storage`.
5. Reply with the backend, the sign-in method, and the open questions in the ADR. The agent does not mark the ADR **Accepted** until you choose.

## Validate in Firefox

1. Optional: `pnpm build:firefox`, open `about:debugging#/runtime/this-firefox`, and load `.output/firefox-mv2/manifest.json`.
2. Confirm the same step 07 behavior. This step does not change the Firefox build.
3. When you choose a sign-in method, check the ADR's Firefox column: email codes need no `identity` permission; OAuth needs a Firefox redirect URL as well as the Chrome one.

## Pixiv URLs

Not applicable. This step does not touch Pixiv.

## Expected results

- ADR 0004 is the only new product document, and it stays **Proposed**.
- The roadmap row for step 08 is **Ready for review**. Step 09 stays **Planned**.
- `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`, and `pnpm build:firefox` exit 0.
- The built extension is unchanged from step 07.

## Known limitations

- No backend, schema, `RemoteProvider`, or sign-in UI. Those are step 09, and only after you accept a choice.
- Cost figures are estimates from published prices and the workload in the ADR. They are not invoices.
- The recommendation is not a decision. A custom API domain and a mail provider stay follow-ups until you choose.
