# Step 13: Mail provider and sign-in decision

- Branch: `step/13-mail-decision`
- Status: Ready for review

## What changed

- [ADR 0009](../adr/0009-mail-provider.md) is **Accepted**. Every compared mail provider and buying a domain are rejected for now. Sign-in becomes a username and password. Sign-up still requires an email address, stored unverified. A forgotten password is reset by an operator. Email sign-in stays a future enhancement. The provider comparison stays in the ADR for that later work.
- [ADR 0004](../adr/0004-backend-and-sign-in.md) carries a supersede note: the sign-in method is superseded by ADR 0009 (2026-12-21). The rest of that record stays as history.
- [ROADMAP.md](../ROADMAP.md) renames this step and rewrites step 14 as username and password sign-in on `step/14-password-sign-in`. [ARCHITECTURE.md](../ARCHITECTURE.md) notes that email-code sign-in is still live until step 14.
- No application code, SDK, account, domain, or permission was added. The Worker and the popup still speak the email-code routes.

## Prerequisites

- None. This step is a document review. No vendor account and no domain purchase are required.
- Optional: the pricing pages linked in the ADR, if you want to re-check a figure. Prices were read on 2026-12-21.
- Production builds, only to confirm the extension is unchanged: `pnpm build` (`.output/chrome-mv3`) and `pnpm build:firefox` (`.output/firefox-mv2`).
- Optional: a deployed staging or production Worker from step 09, if you want to confirm sign-in mail is still unavailable until step 14.

## Validate in Chrome

1. Read [ADR 0009](../adr/0009-mail-provider.md). Confirm **Status** is **Accepted**, and that **Decision** rejects every provider and buying a domain, chooses username and password, requires an unverified email, and leaves forgotten-password reset to an operator.
2. Confirm the options still include Resend, Cloudflare Email Service, Amazon SES, Postmark, and Brevo, and that the registrar table is still there for a later mail step.
3. Read [ADR 0004](../adr/0004-backend-and-sign-in.md). Confirm the Status block and the sign-in bullet both say the sign-in method is superseded by ADR 0009 (2026-12-21).
4. Read [ROADMAP.md](../ROADMAP.md). Confirm step 13 is **Ready for review**, and that step 14 is **Username and password sign-in** on `step/14-password-sign-in`.
5. Optional: `pnpm build`, load `.output/chrome-mv3` unpacked, and confirm the popup and artwork overlay still behave as in step 12. The manifest should still request only `storage` plus the Worker host when `WXT_API_BASE_URL` is set.
6. Optional: with the popup on Remote against a deployed Worker, request a sign-in code. The popup should still say that sign-in mail is not configured. Step 14 replaces that path.

## Validate in Firefox

1. Optional: `pnpm build:firefox`, open `about:debugging#/runtime/this-firefox`, and load `.output/firefox-mv2/manifest.json`.
2. Confirm the same step 12 behavior. This step does not change the Firefox build.
3. Email-code sign-in still needs no `identity` permission in Firefox. Username and password sign-in in step 14 will not add that permission either.

## Pixiv URLs

Not applicable. This step does not touch Pixiv.

## Expected results

- ADR 0009 is **Accepted**. Every provider is rejected. Sign-in is username and password.
- ADR 0004 carries the supersede note.
- The roadmap row for step 13 is **Ready for review**. Step 14 is the password step and stays **Planned**.
- `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`, and `pnpm build:firefox` exit 0.
- The built extension is unchanged from step 12.
- A deployed Worker still returns mail unavailable for `POST /v1/auth/code` until step 14.

## Known limitations

- Username and password sign-in is not implemented yet. That is step 14.
- No mail sender, API key, domain, or DNS records. Mail stays future work.
- Cost figures in the ADR are estimates from published prices. They are not invoices, and they are not incurred while mail stays rejected.
- A custom API domain stays a follow-up. Sign-in does not need one.
- Deployed environments never had working email-code sign-in. Existing user rows without a username will not be able to sign in after step 14; that step's guide will say so.
