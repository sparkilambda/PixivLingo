# Step 13: Mail provider decision

- Branch: `step/13-mail-decision`
- Status: Ready for review

## What changed

- [ADR 0009](../adr/0009-mail-provider.md) compares mail providers for the sign-in codes the Worker sends. It covers Resend, Cloudflare Email Service, Amazon SES, Postmark, and Brevo. For each one it records the free tier, how a Worker calls it, and what is possible without an owned domain.
- The ADR says every reliable option needs a verified domain, compares Cloudflare Registrar, Porkbun, and Namecheap, and recommends Resend plus a `.com` until you choose. Status is **Proposed**. **Decision** is undecided.
- [ROADMAP.md](../ROADMAP.md) and [ARCHITECTURE.md](../ARCHITECTURE.md) link the ADR. No application code, SDK, account, domain, or permission was added.

## Prerequisites

- None. This step is a document review. No vendor account and no domain purchase are required.
- Optional: the pricing pages linked in the ADR, if you want to re-check a figure. Prices were read on 2026-12-21.
- Production builds, only to confirm the extension is unchanged: `pnpm build` (`.output/chrome-mv3`) and `pnpm build:firefox` (`.output/firefox-mv2`).
- Optional: a deployed staging or production Worker from step 09, if you want to confirm sign-in mail is still unavailable.

## Validate in Chrome

1. Read [ADR 0009](../adr/0009-mail-provider.md). Confirm **Status** is **Proposed** and **Decision** is undecided.
2. Check that the options include Resend, Cloudflare Email Service, Amazon SES, Postmark, and Brevo, and that each row covers the free tier, the Worker call, and sending without an owned domain.
3. Confirm the ADR says a verified domain is required, and that the registrar table includes Cloudflare Registrar, Porkbun, and Namecheap.
4. Spot-check two or three cost figures against the linked pricing pages. Note any number that no longer matches.
5. Optional: `pnpm build`, load `.output/chrome-mv3` unpacked, and confirm the popup and artwork overlay still behave as in step 12. The manifest should still request only `storage` plus the Worker host when `WXT_API_BASE_URL` is set.
6. Optional: with the popup on Remote against a deployed Worker, request a sign-in code. The popup should still say that sign-in mail is not configured.

## Validate in Firefox

1. Optional: `pnpm build:firefox`, open `about:debugging#/runtime/this-firefox`, and load `.output/firefox-mv2/manifest.json`.
2. Confirm the same step 12 behavior. This step does not change the Firefox build.
3. Email-code sign-in still needs no `identity` permission in Firefox. The mail provider does not change that.

## Pixiv URLs

Not applicable. This step does not touch Pixiv.

## Expected results

- ADR 0009 is **Proposed** and does not name an accepted provider.
- The roadmap row for step 13 is **Ready for review**. Step 14 stays **Planned**.
- `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`, and `pnpm build:firefox` exit 0.
- The built extension is unchanged from step 12.
- A deployed Worker still returns mail unavailable for `POST /v1/auth/code`.

## Known limitations

- No mail sender, API key, domain, or DNS records. Those wait for your choice and for step 14.
- Cost figures are estimates from published prices and the workload in the ADR. They are not invoices.
- A custom API domain stays a follow-up. Buying a domain for mail does not move the API off `workers.dev` in this step.
- Step 14 does not start until ADR 0009 is **Accepted**.
