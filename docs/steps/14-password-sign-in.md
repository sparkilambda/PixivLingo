# Step 14: Username and password sign-in

- Branch: `step/14-password-sign-in`
- Status: Done

## What changed

- Email codes are gone. The popup Account section has **Sign in** and **Create account**. Sign-up takes a username, an email, and a password. No mail is sent. See [ADR 0010](../adr/0010-password-sign-in.md).
- The username is 3 to 32 characters of `a-z`, `0-9`, and `_`. The username field shows lowercase as you type. The email is required, lowercased, and unique, and it is not verified. A password is 6 to 128 characters.
- Passwords are hashed with PBKDF2-SHA256 through Web Crypto: 100,000 iterations, a per-user salt, and the iteration count stored with the hash. That count is the highest the runtime accepts. It is below the usual recommendation. [ADR 0010](../adr/0010-password-sign-in.md) records that as technical debt, paid down when a mail provider is added.
- A wrong username or password returns the same message. After 5 failed sign-ins, that username is locked for 15 minutes. A sign-in or sign-up error scrolls into view.
- The session stores the username and still stores the email. A stored session without a username is ignored. `local:pendingSignIn` is removed. The popup shows that stored session immediately, then refreshes it from the Worker. Session checks are debounced and reused for 30 seconds. Sign-in and create-account fields are kept in `session:accountDraft` until sign-in, sign-up, sign-out, or the browser closes, because the popup closes when it loses focus.
- The migration deletes every existing account, session, vote, and moderation action. It rebuilds `users` so `username` and `password_hash` are required, adds `sign_in_failures`, and drops `login_codes`. Regions and translations stay. `MAIL_SENDER` and `AUTH_SECRET` are removed.
- `pnpm api:hash-password` prints the SQL an operator runs to set a new password. The password is read from stdin, not from the command line.

## Prerequisites

- Node 24 and pnpm 12. From the repo root: `pnpm install`.
- Current Chrome or Chromium, and Firefox.
- Production builds: `pnpm build` (`.output/chrome-mv3`) and `pnpm build:firefox` (`.output/firefox-mv2`).
- Remote review: copy `.env.example` to `.env` so `WXT_API_BASE_URL` is `http://localhost:8787`. A `worker/.dev.vars` file is not required. Run `pnpm api:migrate:local` and `pnpm api:dev`. Rebuild the extension after creating `.env`.
- Applying the migration deletes every account. Deployed staging and production never had working sign-in, so those rows were not real accounts. Create a new one after migrating. If `pnpm api:migrate:local` reports that `0005_password_sign_in.sql` was already applied with different contents, delete the local D1 state under `.wrangler` and `worker/.wrangler`, then migrate and seed again.
- A Pixiv account is not required. Public artwork pages are enough.

## Validate in Chrome

1. `pnpm build`. Open `chrome://extensions`, enable Developer mode, and choose **Load unpacked**. Select `.output/chrome-mv3`.
2. Open the popup. **Account** should show username and password fields, **Sign in**, **Create account**, and a line that a forgotten password is reset by the operator. There should be no email-code field.
3. Type a username with capitals and a password. The username should show in lowercase as you type. Close the popup and open it again. The sign-in fields should still be filled. They stay until you sign in or the browser closes. Choose **Create account**. Enter an email, a password of at least 6 characters, and the same password again. Close the popup and open it again. The create-account fields should still be filled. They stay until the account is created or the browser closes. Submit. The popup should say **Signed in as** that username.
4. Close the popup and open it again. **Signed in as** that username should appear immediately. You should still be signed in. There is no saved "waiting for a code" state.
5. **Sign out**. Sign in again with the same username in a different case and the same password. That should succeed.
6. Sign out. Sign in with the right username and a wrong password. The popup should say the username or password is wrong, and it should scroll to that message. It should not say which one.
7. Choose **Create account** and reuse the username with a different email. The popup should say the username is taken. Reuse the email with a different username. The popup should say the email is already used.
8. On **Create account**, type two different passwords. The popup should say those passwords do not match, scroll to that message, and you should stay signed out.
9. Sign in with the wrong password five times, then try the right password. The popup should say there were too many attempts and to try again in 15 minutes. Wait, or clear the lock locally:

   ```sh
   pnpm exec wrangler d1 execute pixiv-lingo-local --local --config worker/wrangler.toml --command "UPDATE sign_in_failures SET locked_until = '2020-01-01T00:00:00.000Z' WHERE username = 'YOUR_USERNAME';"
   ```

   The right password should then work.

10. Reset the password without putting it on the command line. Replace the username and the new password below:

    ```sh
    SQL=$(printf '%s\n%s\n' 'YOUR_USERNAME' 'YOUR_NEW_PASSWORD' | pnpm api:hash-password)
    pnpm exec wrangler d1 execute pixiv-lingo-local --local --config worker/wrangler.toml --command "$SQL"
    ```

    Sign in with the new password. The old password should fail. For staging or production, generate `$SQL` the same way, then run one of:

    ```sh
    pnpm exec wrangler d1 execute pixiv-lingo-staging --remote --config worker/wrangler.toml --env staging --command "$SQL"
    pnpm exec wrangler d1 execute pixiv-lingo-production --remote --config worker/wrangler.toml --env production --command "$SQL"
    ```

11. With **Data source** on **Remote** and `pnpm api:dev` running, sign out and try to submit a region. The form should tell you to sign in. Sign in and submit again. The region should appear without a reload.
12. Switch the popup to **Disabled**. The overlay should disappear.
13. Optional, after this Worker is deployed to staging: run `pnpm exec wrangler tail --config worker/wrangler.toml --env staging` and sign up once. A sign-up or sign-in that exceeds the Workers Free CPU limit fails with error 1102. 100,000 PBKDF2 iterations is as high as the runtime allows. Raising it is the technical debt in [ADR 0010](../adr/0010-password-sign-in.md), tied to adding a mail provider.
14. Optional: `pnpm test`. Automated tests use local D1. They do not call a deployed Worker or live Pixiv.

## Validate in Firefox

1. `pnpm build:firefox`.
2. Open `about:debugging#/runtime/this-firefox`.
3. Choose **Load Temporary Add-on** and select `.output/firefox-mv2/manifest.json`.
4. Repeat the Chrome checks: keep sign-in and create-account fields after reopening the popup, create an account, stay signed in after reopening the popup, sign in with a different case, reject a wrong password, a taken username, a taken email, and a mismatched confirmation, and confirm Disabled draws nothing.
5. Firefox may warn that the add-on has no extension id, and the production build logs a data-collection warning. Temporary loading should still succeed.

## Pixiv URLs

- Live check that Remote submit and Disabled still behave: `https://www.pixiv.net/en/artworks/127177883`.
- Same artwork without a language prefix: `https://www.pixiv.net/artworks/127177883`.
- Not an artwork: `https://www.pixiv.net/en/`. The overlay should not appear.
- Playwright still uses the saved `111` and `333` fixtures. This step does not change those tests.

## Expected results

- A new account signs in immediately. The popup shows the username, not the email.
- Sign-in accepts any letter case. The stored username is lowercase.
- Wrong credentials, a taken username, a taken email, and a mismatched confirmation each show their own message.
- The sixth attempt after five failures is locked, including the correct password, until the 15 minutes pass.
- No email is sent. There is no code field.
- Every account has a username and a password hash. Accounts from before this step are gone. Deployed environments never had working sign-in.
- Disabled still draws nothing and does not fetch.
- `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`, and `pnpm build:firefox` exit 0.

## Known limitations

- There is no self-service password reset and no email confirmation. An operator runs the SQL above. Changing the username, email, or password from the popup is a follow-up.
- Sign-up tells you when a username or email is already used. The first person to sign up with an address claims it, because the address is not confirmed.
- 100,000 PBKDF2 iterations is below the OWASP recommendation of 600,000. The runtime refuses a higher count, and Workers Free may not have the CPU time for more. When a mail provider is added, hashing should get stronger, sign-in should rehash, and email recovery should let people who never sign in again replace an old hash. [ADR 0010](../adr/0010-password-sign-in.md) records that debt.
- Accounts from the email-code flow are deleted rather than given a username. There is no real user to preserve.
- IP rate limiting on sign-up stays a follow-up.
- Fixture boxes for `127177883` are placeholders and will not line up with the real artwork.
