# ADR 0005: Remote API, sessions, and the mock/remote setting

- Status: Proposed
- Date: 2026-12-20

## Context

Step 09 implements the read path chosen in [ADR 0004](0004-backend-and-sign-in.md): Cloudflare Workers with D1, email one-time codes, signed-out reads, and no OAuth. That ADR already chose the vendor. This record covers the API contract, how a signed-in session is stored, the host permission for the Worker origin, and the setting that switches `MockProvider` and `RemoteProvider`. Status stays Proposed until the pull request is reviewed.

The Worker lives in `worker/` in the same package as the extension. Local development uses Wrangler and local D1. Staging and production database ids are placeholders until those databases are created with the `apac` location hint.

The sign-in routes, login-code hashing, `MailSender`, and `AUTH_SECRET` in this record are superseded by [ADR 0010](0010-password-sign-in.md). The mock/remote setting is superseded by [ADR 0011](0011-remote-only-builds.md). Sessions and the host permission still stand.

## Decision

- Expose a small JSON API from the Worker:
  - `GET /v1/illusts/:illustId/regions` and `GET /v1/illusts/:illustId/regions/:regionId/translations` work while signed out.
  - `POST /v1/auth/code`, `POST /v1/auth/verify`, `GET /v1/auth/session`, and `POST /v1/auth/sign-out` are the only writes.
  - Any other method on those routes returns 405. Unknown routes return 404.
- Store users, hashed login codes, hashed session tokens, regions, and candidates in D1. Do not add votes or moderation tables in this step.
- Issue an opaque random session token. Store only its SHA-256 hash. The session lasts 30 days and slides forward when it is used with fewer than 15 days left. There is no JWT and no separate refresh token.
- Hash login codes with HMAC-SHA256 and the `AUTH_SECRET` Wrangler secret. A code is six digits, lasts 10 minutes, allows five attempts, and may be sent at most once per 60 seconds per email.
- Deliver mail through a `MailSender` interface. Local Wrangler prints the code to the console. A deployed Worker with no sender returns `503 mail_unavailable`. Choosing a real mail provider stays a follow-up.
- Keep the API base URL in `WXT_API_BASE_URL`. When that value is set, add a host permission for that host. Omit the port from the match pattern, because Firefox ignores a pattern that includes a port. For a localhost URL, also grant `127.0.0.1`, and the reverse. The Worker answers CORS preflight and adds `Access-Control-Allow-Origin: *` so a browser that still applies CORS can read the response. Do not add `identity`.
- Persist `local:providerSource` as `mock` or `remote`, default `mock`. Persist `local:session` with the token, user id, email, and expiry. Persist `local:pendingSignIn` with the email after a code is requested, so closing the popup does not hide the code field. Remote is used only when the setting is `remote` and the build has an API URL.
- Only the background worker calls the API. The popup signs in and out through background messages.

## Options

| Option                                                   | Why it might fit                                                                                                         | Why it might not                                                                             |
| -------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------- |
| Opaque session token hashed in D1                        | Easy to revoke on sign-out, no signing key rotation beyond `AUTH_SECRET` for codes, and the extension stores one secret. | Every authenticated request looks up D1. That is acceptable while writes are rare.           |
| JWT access token plus refresh token                      | Avoids a session lookup on each request.                                                                                 | Sign-out needs a denylist anyway, and two tokens complicate the popup and the worker.        |
| Vendor auth SDK in the extension                         | Less custom code.                                                                                                        | ADR 0004 chose Workers with no built-in end-user auth, and MV3 forbids remotely hosted code. |
| Default the data source to remote when an API URL exists | Closer to production behavior.                                                                                           | CI and local review currently depend on fixtures. Mock stays the default until release.      |
| Put the Worker in a separate pnpm workspace package      | Isolates Wrangler from WXT.                                                                                              | One package keeps `pnpm test` and `pnpm typecheck` as the single check commands.             |

## Consequences

- The production manifest gains a host permission for the Worker host only when `WXT_API_BASE_URL` is set. Builds without that variable still request only `storage`. Local development grants `http://localhost/*` and `http://127.0.0.1/*` rather than a pattern that includes port 8787.
- Session tokens and the user's email live in extension storage. They are never committed.
- `AUTH_SECRET` and any future mail-sender key live in Wrangler secrets or untracked `worker/.dev.vars`.
- Automated tests use local D1 through the Cloudflare Vitest plugin. They do not call a deployed Worker or Pixiv.
- `@cloudflare/vitest-plugin` is the current name of the Workers Vitest integration. The older `@cloudflare/vitest-pool-workers` package does not support Vitest 5.
- Steps 10–12 can reuse `requireUser` and add write routes without changing the read contract.

## Alternatives rejected

- JWTs were rejected because an opaque hashed token is enough for this read-heavy API and is easy to revoke.
- A separate refresh token was rejected because sliding the 30-day session covers the "refresh in the background worker" requirement in ADR 0004.
- Defaulting to remote was rejected so CI and e2e stay on fixtures.
- A Hono or auth library was rejected because the Worker has about six routes.
- Adding `identity` was rejected because email codes do not need it.

## Addendum (2026-12-22)

Step 20 adds an hourly cron trigger on the Worker. The scheduled handler deletes sessions whose `expires_at` is in the past, and `sign_in_failures` rows whose `updated_at` is older than the 15-minute lock window and whose lock has ended. A lookup still deletes an expired session it finds. The cron is the background cleanup for rows nobody looks up. Staging and production declare the same schedule.
