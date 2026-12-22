# ADR 0009: Mail provider and sign-in method

- Status: Accepted
- Date: 2026-12-21

## Context

[ADR 0004](0004-backend-and-sign-in.md) chose Cloudflare Workers with D1 and email one-time codes, and left the mail sender open. [ADR 0005](0005-remote-api-and-sessions.md) added the `MailSender` interface. Local Wrangler prints the code. Staging and production set `MAIL_SENDER = "none"` in [worker/wrangler.toml](../../worker/wrangler.toml), so a deployed `POST /v1/auth/code` returns `503 mail_unavailable`. [worker/src/mail.ts](../../worker/src/mail.ts) has only `consoleMailSender`.

Step 13 of [docs/ROADMAP.md](../ROADMAP.md) started as the mail-provider comparison. It adds no application code, SDK, account, or permission. There is no owned domain today. The API stays on `workers.dev` and the landing page stays on `github.io`.

The roadmap required Resend, Cloudflare Email Service, Amazon SES, and Postmark. The user also asked to include Brevo, and to compare registrars if a domain is required. Figures below were read from the linked vendor pages on 2026-12-21. Prices change; re-check the source before paying.

On 2026-12-21, during the step 13 review, the user rejected every mail provider for now. A free app should not take on a mail vendor, a verified domain, and a monthly send cap just to sign in. Sign-in becomes a username and password. Sign-up still collects an email address, stored unverified, for a later confirmation and recovery step. A forgotten password is reset by an operator. Email sign-in, account confirmation, and self-service recovery stay a future enhancement. That choice is recorded in **Decision**. The comparison stays in this record so a later mail step can reuse it.

## Requirements

**Mail, if it returns.** One short plain-text message per sign-in request: the code and an expiry line. The sender must reach any address the user types, not only a verified test inbox.

**Runtime.** The Worker handles sign-in. Local development and tests never send real mail. A deployed Worker with no sender still returns `503 mail_unavailable` until step 14 removes that path.

**Domain.** Gmail's sender guidelines, in force since February 2024, require SPF or DKIM for mail to personal Gmail accounts, and they forbid impersonating a Gmail `From` header. Yahoo asks for SPF or DKIM from every sender. A free-mail `From` address sent through a third party cannot publish those records. A reliable production sender therefore needs a domain whose DNS the project controls.

**Price.** Weighted with the rest of the stack. Hobby should stay free or nearly free. Growing should not jump to a $15–$20 floor unless the free tier cannot send to real users.

**Privacy.** Step 25's privacy policy has to name what sign-in stores. After this decision that is the username, the password hash, and the unverified email address. No mail processor is named until mail returns.

**Account, after the 2026-12-21 choice.** Sign-up takes a username, a password, and an email address. The email is required, trimmed, and lowercased, and it is not verified. The username is the sign-in name and the default public name. Step 22 lets the user choose a different display name. A forgotten password is reset by an operator with a documented command.

## Decision

The user chose this on 2026-12-21, in the step 13 review.

- No mail provider is chosen now. Resend, Cloudflare Email Service, Amazon SES, Postmark, and Brevo are rejected for now. Buying a domain is rejected for now. The reason is cost and setup for a free app.
- Sign-in becomes a username and password. This replaces the email one-time code from [ADR 0004](0004-backend-and-sign-in.md).
- Sign-up requires an email address. It is stored, not verified, and no mail is sent. The address is kept for future account confirmation and recovery.
- A forgotten password is reset by an operator. There is no self-service recovery in this decision.
- The sign-in username is the default display name until the user chooses another in step 22.
- Email sign-in, account confirmation, and self-service password recovery stay a future enhancement. When that work starts, it reopens the provider comparison in this record.
- Step 14 implements username and password sign-in and removes the mail path. It does not send mail.

## Workload

The scales reuse [ADR 0004](0004-backend-and-sign-in.md). A month is 30 days. Each successful sign-in is one send. Retries and the 60-second throttle are ignored; they do not change which plan a scale needs. These figures matter only if mail returns.

| Scale   | Monthly users | Sends / month | Peak sends / day | Notes                                              |
| ------- | ------------- | ------------- | ---------------- | -------------------------------------------------- |
| Hobby   | 100           | 300           | 30               | Fits a free tier that can reach any inbox          |
| Growing | 5,000         | 10,000        | 500              | Past Resend's free daily cap and Postmark's 100    |
| Popular | 50,000        | 100,000       | 5,000            | Paid plans; daily caps on free tiers are exhausted |

## Options

| Option                   | Why it might fit                                                                                                                                                                                                                                                                                                        | Why it might not                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| ------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Resend                   | Free forever: 3,000 transactional emails per month, capped at 100 per day. The Worker `POST`s JSON to `https://api.resend.com/emails` with a Bearer key. No SDK is required. Pro starts at $20/month for 50,000 emails and has no daily cap. Sending region can be Tokyo (`ap-northeast-1`) or São Paulo (`sa-east-1`). | Production sending requires a verified domain. `onboarding@resend.dev` can deliver only to the Resend account email. Account data, including message content and logs, is stored in the United States regardless of sending region. Free stops at 100 sends per UTC day, so growing does not fit Free.                                                                                                                                                                 |
| Cloudflare Email Service | Same vendor as the Worker. A `send_email` binding calls `env.EMAIL.send()` with no API key in the Worker. Workers Paid includes 3,000 outbound emails per month, then $0.35 per 1,000. Onboarding a domain adds SPF, DKIM, and DMARC.                                                                                   | Email Sending is still labelled beta. Sending to any recipient requires Workers Paid ($5/month minimum). The zone must use Cloudflare DNS. Workers Free can send only to verified destination addresses. New accounts start with a conservative daily quota whose starting number is not published.                                                                                                                                                                    |
| Amazon SES               | Lowest per-email price in this comparison. À la carte outbound is $0.10 per 1,000. New accounts start on Essentials at $0.16 per 1,000, with no monthly minimum. SES is available in Tokyo and Singapore. The customer chooses the AWS region.                                                                          | The Worker must SigV4-sign `POST https://email.{region}.amazonaws.com/v2/email/outbound-emails`. That needs a signing library such as `aws4fetch`, which is a new dependency. New accounts sit in a sandbox: 200 messages per 24 hours, and only to verified recipients, until production access is granted (initial response within 96 hours). The SES-specific free tier is gone for new customers; new AWS accounts get up to $200 in general credits for 6 months. |
| Postmark                 | Strong transactional focus. The Worker `POST`s JSON to `https://api.postmarkapp.com/email` with a server token. Free developer plan: 100 emails per month, never expires. Paid plans have no daily cap.                                                                                                                 | Free cannot cover hobby at 300 sends. The next plan is Basic at $15/month for 10,000 emails. New accounts are reviewed by hand and, until approved, can send only to addresses on domains added to the account. A sender signature needs a mailbox on a private domain the sender controls; Gmail and Yahoo addresses are refused. Data is stored in the United States.                                                                                                |
| Brevo                    | Free forever: 300 sends per day, shared by marketing and transactional mail. The Worker `POST`s JSON to `https://api.brevo.com/v3/smtp/email` with an `api-key` header. Starter starts at $9/month from 5,000 emails. Data is stored in the EU (France, Germany, and Belgium).                                          | A sender on an unauthenticated domain is verified by a code sent to that mailbox, but Brevo says free sender domains such as Gmail cannot be authenticated and that an owned domain is required to meet Gmail and Yahoo rules. New accounts can sit in "Pending validation" or "Under review" before sending. Free mail always includes a "Sent with Brevo" sticker. The product is a marketing suite; transactional sending is one feature.                           |

## Cost

Estimated monthly mail cost, excluding tax and the domain. "About" means the figure follows from the workload above. Domain cost is separate and is about $8–$20 per year. These costs are not incurred while mail stays rejected.

| Option                   | Hobby (300 / month)                                                                                             | Growing (10,000 / month)                                                                                                                     | Popular (100,000 / month)                                                                                                                                              |
| ------------------------ | --------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Resend                   | $0 on Free, if no day exceeds 100 sends.                                                                        | $20 Pro (50,000 included). Free cannot do 500/day.                                                                                           | $35 Pro (100,000 included).                                                                                                                                            |
| Cloudflare Email Service | $5 Workers Paid. The 300 sends are inside the 3,000 included. Workers Free cannot send to arbitrary recipients. | $5. 10,000 is over 3,000, so about $2.45 extra, about $7.45. If growing already needs Workers Paid for D1, the mail increment is that $2.45. | $5 + 97,000 × $0.35/1,000 ≈ $39.                                                                                                                                       |
| Amazon SES               | About $0.05 on Essentials, or $0.03 à la carte, after any Free Tier credits.                                    | About $1.60 Essentials, or $1.00 à la carte.                                                                                                 | About $16 Essentials, or $10 à la carte.                                                                                                                               |
| Postmark                 | $15 Basic. Free stops at 100 emails per month.                                                                  | $15 Basic (10,000 included).                                                                                                                 | About $133.50 on Pro: $16.50 plus 90,000 extra at $1.30 per 1,000. The pricing slider may list a different 100,000 step; re-check before paying.                       |
| Brevo                    | $0 on Free (300/day).                                                                                           | $0 on Free if no day exceeds 300, otherwise Starter from $9.                                                                                 | Starter or higher. The pricing page lists Starter from 5,000 emails and Professional from 150,000; the exact Starter step for 100,000 was not confirmed on 2026-12-21. |

## Without an owned domain

Every option in this comparison can send a test message without a domain the project owns. None of them can reliably deliver a sign-in code to an arbitrary user that way.

- **Resend.** `onboarding@resend.dev` delivers only to the account email. Any other recipient returns 403 until a domain is verified.
- **Cloudflare Email Service.** A sending domain must be onboarded, and Email Service requires Cloudflare DNS. Workers Free, and any send before a domain is onboarded, reaches only verified destination addresses.
- **Amazon SES.** The sandbox sends only to verified addresses or domains. Production access still requires a verified From identity. A verified personal mailbox can be that identity, but Gmail and Yahoo then see a third party sending as their domain.
- **Postmark.** A sender signature must be a mailbox on a private domain. Postmark's docs say Gmail and Yahoo addresses are treated as spoofing.
- **Brevo.** An unauthenticated sender can be confirmed by email, including a free mailbox, but Brevo says free sender domains cannot be authenticated and that an owned domain is required for Gmail and Yahoo compliance.

A free subdomain (`eu.org`, a dynamic-DNS name, `github.io`) is not a substitute. The project does not control the apex, mailbox providers treat those names as abuse-prone, and several mail hosts refuse them.

## Domain and registrar

One domain would be enough for mail: a From address such as `noreply@`, plus SPF, DKIM, and DMARC records. The same domain could later host the API and the landing page. This decision buys none of that. This step adds no host permission and does not move the API off `workers.dev`.

| Registrar            | `.com` first year / renewal                | `.dev` first year / renewal        | `.app` first year / renewal        | WHOIS privacy                             | DNS                                         |
| -------------------- | ------------------------------------------ | ---------------------------------- | ---------------------------------- | ----------------------------------------- | ------------------------------------------- |
| Cloudflare Registrar | $11.17 / $11.17                            | $8.20 / $12.20                     | $8.20 / $14.20                     | Free redaction where the registry permits | Must use Cloudflare nameservers             |
| Porkbun              | $11.81 / $11.81                            | $8.75 sale, then $12.87 / $12.87   | $8.75 sale, then $14.93 / $14.93   | Free                                      | Any DNS; Porkbun also offers Cloudflare DNS |
| Namecheap            | $11.38 holiday sale (list $15.98) / $19.98 | $10.98 sale (list $15.98) / $20.98 | $10.98 sale (list $17.98) / $22.98 | Free for life on these TLDs               | Any DNS                                     |

Namecheap adds a $0.20 ICANN fee on some TLDs at checkout. Cloudflare Registrar is at-cost and locks DNS to Cloudflare, which Cloudflare Email Service already requires. Porkbun's renewal stays close to the first-year price and does not force a DNS host. Namecheap's `.com` renewal is the expensive one in this table.

If mail returns, register a `.com` at Cloudflare Registrar when the provider is Cloudflare Email Service, because that zone must be on Cloudflare DNS. Otherwise register a `.com` at Cloudflare Registrar or Porkbun. Prefer `.com` over a cheap first-year TLD whose renewal jumps.

## When mail returns

If a later step brings email sign-in, confirmation, or recovery back, start from **Resend** plus a `.com` at **Cloudflare Registrar** or **Porkbun**. That was the recommendation before the 2026-12-21 choice, and the comparison above is still the record.

- Hobby stayed on Resend Free: 300 sends a month and a peak of 30 a day sit under 3,000/month and 100/day.
- The Worker already uses `fetch`. A mail step would add one HTTPS call and a Wrangler secret. No SDK and no request signing.
- Growing was $20/month. Cloudflare Email Service was cheaper at that scale only after Workers Paid, and it was still beta. Postmark started at $15, and its free plan could not cover hobby. SES was cheaper still, and it added sandbox approval plus SigV4.

Cloudflare Email Service remains the runner-up if Workers Paid and the beta label are acceptable. SES, Brevo, and Postmark stay in the Options table for that later choice.

## Consequences

Step 14 implements username and password sign-in. Until that step ships, the live Worker still speaks the email-code routes, and a deployed Worker still returns `503 mail_unavailable`.

- Step 14 adds `users.username` and `users.password_hash`, drops `login_codes`, and replaces `/v1/auth/code` and `/v1/auth/verify` with sign-up and sign-in.
- Step 14 removes `MailSender`, `MAIL_SENDER`, and `mail_unavailable` from the Worker, the popup, and the tests.
- No domain, mail account, or new host permission is required.
- An operator resets a forgotten password with a documented `wrangler d1 execute` command. The popup does not offer recovery.
- The stored email is required and unverified. [ADR 0010](0010-password-sign-in.md) makes it unique: sign-up returns `email_taken` when the address is already stored.
- Step 25's privacy policy names the stored email address and the password hashes. It names no mail processor.
- A custom API domain and the landing-page domain stay follow-ups. Neither is required for sign-in.

## Open questions

Answered on 2026-12-21:

1. Mail provider: none for now. Every compared provider is rejected.
2. Domain: do not buy one now.
3. Sign-in: username and password, replacing the email one-time code.
4. Email at sign-up: required, stored, and unverified.
5. Forgotten password: an operator resets it.
6. Public name: the username, until the user chooses a display name in step 22.

Step 14 still records these in its own ADR:

1. Password hashing parameters: PBKDF2-SHA256 through Web Crypto, a per-user salt, and the iteration count stored with the hash.
2. Email uniqueness: unique, recorded in [ADR 0010](0010-password-sign-in.md). An unconfirmed address can be claimed by the first sign-up.
3. Username rules, password length, and the sign-in lockout.

## Alternatives rejected

- Resend was rejected for now because production sending needs a verified domain, Free stops at 100 sends per day, and a free app should not take on that vendor yet.
- Cloudflare Email Service was rejected for now because sending to any recipient needs Workers Paid, Email Sending is still beta, and the zone must use Cloudflare DNS.
- Amazon SES was rejected for now because a new account sits in a sandbox until production access is granted, and the Worker would need a SigV4 signing library.
- Postmark was rejected for now because the free plan stops at 100 emails per month and the next plan starts at $15/month, after a manual account review.
- Brevo was rejected for now because a reliable sender still needs an owned domain, new accounts can sit in review, and Free mail carries a Brevo sticker.
- Buying a domain was rejected for now because sign-in no longer sends mail, and the API can stay on `workers.dev`.
- A free subdomain was rejected because the project does not control the apex, and mailbox providers treat those names as abuse-prone.
- Email one-time codes were rejected for now because they need a mail provider and a verified domain before a real user can sign in.
- A one-time recovery code shown at sign-up was rejected because the user chose an operator reset instead.

## Sources

Read 2026-12-21:

- [Resend pricing](https://resend.com/pricing), [account quotas](https://resend.com/docs/knowledge-base/account-quotas-and-limits), [transactional pricing](https://resend.com/docs/knowledge-base/what-is-resend-pricing), [verified domains](https://resend.com/docs/dashboard/domains/introduction), [resend.dev restriction](https://resend.com/docs/knowledge-base/403-error-resend-dev-domain), [send email](https://resend.com/docs/api-reference/emails/send-email), [regions](https://resend.com/docs/dashboard/domains/regions), [GDPR and data location](https://resend.com/security/gdpr)
- [Cloudflare Email Service](https://developers.cloudflare.com/email-service/), [pricing](https://developers.cloudflare.com/email-service/platform/pricing/), [limits](https://developers.cloudflare.com/email-service/platform/limits/), [send emails](https://developers.cloudflare.com/email-service/get-started/send-emails/), [Workers API](https://developers.cloudflare.com/email-service/api/send-emails/workers-api/), [changelog](https://developers.cloudflare.com/email-service/platform/changelog/), [Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/), [metrics retention](https://developers.cloudflare.com/email-service/observability/metrics-analytics/)
- [Amazon SES pricing](https://aws.amazon.com/ses/pricing/), [production access](https://docs.aws.amazon.com/ses/latest/dg/request-production-access.html), [identities](https://docs.aws.amazon.com/ses/latest/dg/creating-identities.html), [SendEmail](https://docs.aws.amazon.com/ses/latest/APIReference-V2/API_SendEmail.html), [SES regions](https://aws.amazon.com/about-aws/whats-new/2025/06/amazon-simple-email-service-new-aws-regions/), [AWS data privacy](https://aws.amazon.com/compliance/data-privacy-faq/)
- [Postmark pricing](https://postmarkapp.com/pricing), [sender signatures](https://postmarkapp.com/developer/user-guide/managing-your-account/managing-sender-signatures), [account approval](https://postmarkapp.com/support/article/1084-how-does-the-account-approval-process-work), [Email API](https://postmarkapp.com/developer/api/email-api), [GDPR FAQ](https://postmarkapp.com/support/article/1218-gdpr-faq)
- [Brevo pricing](https://www.brevo.com/pricing/), [Free plan limits](https://help.brevo.com/hc/en-us/articles/208580669-FAQs-What-are-the-limits-of-the-Free-plan), [senders](https://help.brevo.com/hc/en-us/articles/208836149-Create-a-new-sender-name-and-email-address), [transactional email](https://developers.brevo.com/docs/send-a-transactional-email), [data storage](https://help.brevo.com/hc/en-us/articles/360001005510-Data-storage-location), [sending status](https://help.brevo.com/hc/en-us/articles/360017299259-Understanding-your-email-sending-status-in-the-Deliverability-center)
- [Gmail sender guidelines](https://support.google.com/mail/answer/81126?hl=en), [Yahoo sender best practices](https://senders.yahooinc.com/best-practices/)
- [Cloudflare Registrar](https://www.cloudflare.com/products/registrar/), [Cloudflare Registrar prices](https://pricing.registrar.cloudflare.com/), [Register a domain](https://developers.cloudflare.com/registrar/get-started/register-domain/), [Porkbun pricing](https://porkbun.com/products/domains), [Porkbun .com](https://porkbun.com/tld/com), [Namecheap domain prices](https://www.namecheap.com/domains/)

Not confirmed on 2026-12-21: the starting daily quota for a new Cloudflare Email Sending account; the Brevo Starter price at 100,000 emails; Postmark's pricing-slider figure at 100,000 emails, as distinct from the published overage rates used in the cost table.
