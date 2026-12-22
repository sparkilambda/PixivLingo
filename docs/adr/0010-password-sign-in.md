# ADR 0010: Username and password sign-in

- Status: Proposed
- Date: 2026-12-21

## Context

[ADR 0009](0009-mail-provider.md) replaced email one-time codes with username and password sign-in. Sign-up still collects an email address, no mail is sent, and an operator resets a forgotten password. Step 14 of [docs/ROADMAP.md](../ROADMAP.md) implements that choice. This record is the API contract and the hashing parameters. It supersedes the auth parts of [ADR 0005](0005-remote-api-and-sessions.md): the `/v1/auth/code` and `/v1/auth/verify` routes, login-code hashing, `MailSender`, `MAIL_SENDER`, `mail_unavailable`, `local:pendingSignIn`, and `AUTH_SECRET`. Sessions and the host permission in that record still stand. The mock/remote setting is superseded by [ADR 0011](0011-remote-only-builds.md).

On 2026-12-21, while planning step 14, the user decided three points that [ADR 0009](0009-mail-provider.md) had left open or the other way: email is unique, PBKDF2 uses 100,000 iterations, and `AUTH_SECRET` is removed.

## Decision

- `POST /v1/auth/sign-up` takes `{ username, email, password }` and returns `200 { token, user: { id, username, email, role }, expiresAt }`. `POST /v1/auth/sign-in` takes `{ username, password }` and returns the same payload. Both replace `/v1/auth/code` and `/v1/auth/verify`.
- `GET /v1/auth/session` returns `{ id, username, email, role }`. `POST /v1/auth/sign-out` is unchanged. The session token, its SHA-256 hash, the 30-day lifetime, and the 15-day slide are unchanged from [ADR 0005](0005-remote-api-and-sessions.md).
- Username: trim, lowercase, then require `^[a-z0-9_]{3,32}$`. Sign-up returns `400 invalid_username` otherwise. Stored lowercase, so `Reader` and `reader` are the same name. A unique index enforces that. A duplicate returns `409 username_taken`.
- Email: required, trimmed, and lowercased, using the existing address check. It is not verified. It is unique. Sign-up returns `400 invalid_email` for a bad address and `409 email_taken` when the address is already stored. A unique-constraint race on either column returns the same 409. The cost is that sign-up reveals whether an address already has an account, and the first person to sign up with an address claims it before anyone confirms it.
- Password: not trimmed, normalized to NFC, 6 to 128 code points. Six characters is enough because this account is not a high-value secret. Sign-up returns `400 invalid_password` otherwise. Sign-in does not return these validation codes. A wrong username, a wrong password, or a malformed sign-in body returns `401 invalid_credentials`.
- Hash with PBKDF2-SHA256 through Web Crypto. No new dependency. A per-user 16-byte salt and a 32-byte derived key. The stored form is `pbkdf2-sha256$<iterations>$<salt base64>$<hash base64>`. New hashes use 100,000 iterations, the highest count workerd accepts. Verification reads the count from the stored string. Comparison is constant time. When the username is missing or has no hash, verification still runs against a fixed dummy hash, so a missing account takes as long as a wrong password.
- Lockout is per normalized username in `sign_in_failures`, whether or not that username exists. Failures older than 15 minutes stop counting. The 5th failure sets a lock of 15 minutes. While locked, sign-in returns `429 { error: 'locked', until }` and does not check the password. After the lock expires, the count starts over. A successful sign-in deletes the row.
- `users.username` and `users.password_hash` are both required. The migration deletes every existing account, along with sessions, votes, and moderation actions, because those accounts have no username or password. Deployed environments never had working sign-in. Regions and translations stay. The migration also drops `login_codes`.
- `AUTH_SECRET` is removed. It only keyed login-code HMACs. Session tokens stay plain SHA-256 of a random value.
- The popup Account section has sign-in and sign-up forms. `local:session` stores `username` and keeps `email`. `local:pendingSignIn` is removed. A stored session without a username is ignored, so that browser signs in again. The popup draws that stored session first, then refreshes `GET /v1/auth/session`. Overlapping refreshes are debounced, and a check from the last 30 seconds is reused, so opening the popup does not call the Worker every time. The sign-in and create-account fields, including the password, are kept in `session:accountDraft` until sign-in, sign-up, or the browser closes. The popup itself closes when it loses focus, so that draft is what keeps the form.
- An operator sets a new password with `pnpm api:hash-password`, which reads the username and password from stdin and prints the `UPDATE`. The step guide gives the `wrangler d1 execute` command. The popup does not offer recovery.

## Options

| Option                                              | Why it might fit                                                                                                                        | Why it might not                                                                                                                                                                                |
| --------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Unique email                                        | Stops two accounts from sharing an address, and the column is already `UNIQUE`. No table rebuild.                                       | Sign-up reveals whether an address is taken. An unconfirmed address can be claimed by whoever signs up first.                                                                                   |
| Email not unique until confirmation                 | Nobody can block someone else's address before a mail provider exists. This is what [ADR 0009](0009-mail-provider.md) first wrote down. | Needs a table rebuild to drop the unique constraint, and two accounts can store the same address.                                                                                               |
| 100,000 PBKDF2 iterations                           | Highest count workerd accepts. No new dependency. The count is stored, so a later hash can use more.                                    | Below the OWASP recommendation of 600,000. Workers Free allows about 10 ms of CPU per request, so sign-up and sign-in may fail with error 1102. The step guide asks for a CPU check on staging. |
| 600,000 PBKDF2 iterations                           | Matches the OWASP recommendation for PBKDF2-SHA256.                                                                                     | workerd rejects a count above 100,000.                                                                                                                                                          |
| Keep `AUTH_SECRET` as a pepper                      | An extra HMAC after PBKDF2, so a stolen database still needs the secret.                                                                | The reset script would need the secret too. The secret existed only for login codes.                                                                                                            |
| A password-hashing library (bcrypt, argon2, scrypt) | A memory-hard function resists GPUs better than PBKDF2.                                                                                 | A new dependency, and a Worker may not be able to run it. [ADR 0009](0009-mail-provider.md) already ruled out new mail machinery for the same reason: keep this step small.                     |

## Consequences

- Sign-up and sign-in need no mail provider, domain, or new host permission.
- `worker/wrangler.toml` no longer sets `MAIL_SENDER`. `worker/.dev.vars` no longer needs `AUTH_SECRET`.
- Step 25's privacy policy names the username, the password hash, and the stored email address. It names no mail processor.
- Changing the iteration count later does not invalidate old hashes. Verification uses the count stored with each hash.
- Workers Free CPU time is the practical limit on hashing cost. Staging should be watched with `wrangler tail` after this step ships.

## Technical debt

100,000 PBKDF2 iterations is below the OWASP recommendation of 600,000 for PBKDF2-SHA256. The count is capped by workerd, and Workers Free allows about 10 ms of CPU per request. This debt is paid down in the step that adds a mail provider, the same step as email sign-in and self-service recovery in [ADR 0009](0009-mail-provider.md):

- Raise password hashing strength by one of these: more iterations if the runtime and plan allow it, a stronger function such as Argon2id or scrypt if a Worker can run one, or a paid plan's CPU budget.
- Rehash on sign-in. The iteration count stored with each hash makes the old form detectable.
- Users who never sign in again keep the weaker hash. Self-service recovery by email gives those users, and anyone else, a way to reset to a new hash without an operator. Without mail, an operator would have to reset every one of them.

## Alternatives rejected

- Leaving email non-unique was rejected on 2026-12-21. The user required email to be unique. The column already had that constraint.
- 600,000 PBKDF2 iterations was rejected because workerd refuses a count above 100,000.
- Keeping `AUTH_SECRET` as a pepper was rejected. Login codes were the only reason it existed, and a pepper would make the operator reset depend on the secret.
- Adding a bcrypt, Argon2, or scrypt library was rejected for this step. Web Crypto PBKDF2 needs no dependency. A stronger function is technical debt, paid down when mail returns.
- Returning `invalid_username` or `invalid_password` from sign-in was rejected. Sign-in answers `invalid_credentials` so the response does not teach the rules or confirm that a username exists.
- Counting lockout failures only for usernames that exist was rejected. That would reveal which usernames are registered.
