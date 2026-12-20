# Step 08: Backend decision

- Branch: `step/08-backend-decision`
- Status: Ready for review

## What changed

- [ADR 0004](../adr/0004-backend-and-sign-in.md) compares backends and sign-in methods for steps 09–12. It covers Supabase, Firebase, Cloudflare Workers with D1, DigitalOcean, PocketBase on Hetzner, and Neon behind a Worker.
- The user accepted the recommendation on 2026-12-20. The ADR status is **Accepted**. The choice is Cloudflare Workers with D1, email one-time codes, signed-out reads, no OAuth provider yet, and an Asia-Pacific D1 location hint.
- [ROADMAP.md](../ROADMAP.md) and [ARCHITECTURE.md](../ARCHITECTURE.md) link the ADR. No application code, SDK, account, or permission was added.

## Prerequisites

- None. This step is a document review. No vendor account is required.
- Optional: the pricing pages linked in the ADR, if you want to re-check a figure. Prices were read on 2026-12-19.
- Production builds, only to confirm the extension is unchanged: `pnpm build` (`.output/chrome-mv3`) and `pnpm build:firefox` (`.output/firefox-mv2`).

## Validate in Chrome

1. Read [ADR 0004](../adr/0004-backend-and-sign-in.md). Confirm **Status** is **Accepted** and **Decision** names Workers with D1, email one-time codes, signed-out reads, and the `apac` location hint.
2. Check that the options include at least Supabase, Firebase, and Cloudflare Workers with D1, and that sign-in is compared for Chrome and Firefox.
3. Spot-check two or three cost figures against the linked pricing pages. Note any number that no longer matches.
4. Optional: `pnpm build`, load `.output/chrome-mv3` unpacked, and confirm the popup and artwork overlay still behave as in step 07. The manifest should still request only `storage`.

## Validate in Firefox

1. Optional: `pnpm build:firefox`, open `about:debugging#/runtime/this-firefox`, and load `.output/firefox-mv2/manifest.json`.
2. Confirm the same step 07 behavior. This step does not change the Firefox build.
3. Email-code sign-in needs no `identity` permission in Firefox. OAuth is deferred.

## Pixiv URLs

Not applicable. This step does not touch Pixiv.

## Expected results

- ADR 0004 is **Accepted** and records the user's choice.
- The roadmap row for step 08 is **Ready for review**. Step 09 stays **Planned**.
- `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`, and `pnpm build:firefox` exit 0.
- The built extension is unchanged from step 07.

## Known limitations

- No backend, schema, `RemoteProvider`, or sign-in UI. Those are step 09.
- Cost figures are estimates from published prices and the workload in the ADR. They are not invoices.
- The mail provider and a custom API domain are still follow-ups. OAuth stays open for a later enhancement.
- The `apac` hint asks D1 to place the primary in Asia-Pacific. It does not guarantee a country.
