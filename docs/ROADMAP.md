# Roadmap

One branch per step (`step/NN-slug`), cut from `main`. Status words are defined in [WORKFLOW.md](WORKFLOW.md). Do not start a step until every earlier step is **Done** and merged to `main`.

The agent writes the validation guide, marks the row **Ready for review**, and stops. You review and may ask for changes while the row stays **Ready for review**. When you ask for the pull request, the agent sets the row to **Done**, then opens the pull request. A further review happens on GitHub, and any changes there are committed while the row stays **Done**. You merge the pull request on GitHub.

The beta release for a group of testers happens after step 45 is merged. Step 37 rebrands the project to Popyomi. Step 46 is the public landing page and store launch. Step 44 is the last step allowed to wipe and recreate the D1 databases. After step 44, every migration must keep existing data.

| Step                                                                                                                | Branch                            | Status  |
| ------------------------------------------------------------------------------------------------------------------- | --------------------------------- | ------- |
| [00 Bootstrap](#00-bootstrap)                                                                                       | committed on `main`               | Done    |
| [01 Extension scaffold](#01-extension-scaffold)                                                                     | `step/01-extension-scaffold`      | Done    |
| [02 Settings and modes](#02-settings-and-modes)                                                                     | `step/02-settings-modes`          | Done    |
| [03 Pixiv page detection](#03-pixiv-page-detection)                                                                 | `step/03-page-detection`          | Done    |
| [04 Data model and mock provider](#04-data-model-and-mock-provider)                                                 | `step/04-mock-provider`           | Done    |
| [05 Overlay rendering](#05-overlay-rendering)                                                                       | `step/05-overlay`                 | Done    |
| [06 Translation mode](#06-translation-mode)                                                                         | `step/06-translation-mode`        | Done    |
| [07 Study mode](#07-study-mode)                                                                                     | `step/07-study-mode`              | Done    |
| [08 Backend decision](#08-backend-decision)                                                                         | `step/08-backend-decision`        | Done    |
| [09 Backend and RemoteProvider](#09-backend-and-remoteprovider)                                                     | `step/09-remote-provider`         | Done    |
| [10 Submit translations](#10-submit-translations)                                                                   | `step/10-submit-translations`     | Done    |
| [11 Ratings and ranking](#11-ratings-and-ranking)                                                                   | `step/11-ratings`                 | Done    |
| [12 Moderation](#12-moderation)                                                                                     | `step/12-moderation`              | Done    |
| [13 Mail provider and sign-in decision](#13-mail-provider-and-sign-in-decision)                                     | `step/13-mail-decision`           | Done    |
| [14 Username and password sign-in](#14-username-and-password-sign-in)                                               | `step/14-password-sign-in`        | Done    |
| [15 Remote-only builds](#15-remote-only-builds)                                                                     | `step/15-remote-only`             | Done    |
| [16 Popup redesign](#16-popup-redesign)                                                                             | `step/16-popup-redesign`          | Done    |
| [17 Region panel polish](#17-region-panel-polish)                                                                   | `step/17-region-panel`            | Done    |
| [18 Correctness and security fixes](#18-correctness-and-security-fixes)                                             | `step/18-correctness`             | Done    |
| [19 Client refactor](#19-client-refactor)                                                                           | `step/19-client-refactor`         | Done    |
| [20 Worker hardening](#20-worker-hardening)                                                                         | `step/20-worker-hardening`        | Done    |
| [21 User profiles](#21-user-profiles)                                                                               | `step/21-user-profiles`           | Done    |
| [22 Display names](#22-display-names)                                                                               | `step/22-display-names`           | Done    |
| [23 Extension icon](#23-extension-icon)                                                                             | `step/23-icon`                    | Done    |
| [24 Test builds](#24-test-builds)                                                                                   | `step/24-test-builds`             | Done    |
| [25 Region edits and panel placement](#25-region-edits-and-panel-placement)                                         | `step/25-region-edits`            | Done    |
| [26 Preload hover translations](#26-preload-hover-translations)                                                     | `step/26-preload-translations`    | Done    |
| [27 README and license](#27-readme-and-license)                                                                     | `step/27-readme-license`          | Done    |
| [28 Deploy environments decision](#28-deploy-environments-decision)                                                 | `step/28-deploy-environments`     | Done    |
| [29 CI deploys Worker and migrations](#29-ci-deploys-worker-and-migrations)                                         | `step/29-ci-deploy`               | Done    |
| [30 Region owner edits](#30-region-owner-edits)                                                                     | `step/30-region-owner-edits`      | Done    |
| [31 Reports and moderation page](#31-reports-and-moderation-page)                                                   | `step/31-reports-moderation-page` | Done    |
| [32 Translation requests](#32-translation-requests)                                                                 | `step/32-translation-requests`    | Done    |
| [33 Browse page](#33-browse-page)                                                                                   | `step/33-browse-page`             | Done    |
| [34 Translated tag on Pixiv listings](#34-translated-tag-on-pixiv-listings)                                         | `step/34-listing-tags`            | Done    |
| [35 Public profiles and privacy](#35-public-profiles-and-privacy)                                                   | `step/35-public-profiles`         | Done    |
| [36 Achievements and following](#36-achievements-and-following)                                                     | `step/36-badges-following`        | Done    |
| [37 Rebranding](#37-rebranding)                                                                                     | `step/37-rebranding`              | Done    |
| [38 Translation edits](#38-translation-edits)                                                                       | `step/38-translation-edits`       | Planned |
| [39 Expanded image scroll](#39-expanded-image-scroll)                                                               | `step/39-expanded-image-scroll`   | Planned |
| [40 Mail provider and domain decision](#40-mail-provider-and-domain-decision)                                       | `step/40-mail-domain-decision`    | Planned |
| [41 Email confirmation, API domain, and password recovery](#41-email-confirmation-api-domain-and-password-recovery) | `step/41-email-confirmation`      | Planned |
| [42 Region terminology](#42-region-terminology)                                                                     | `step/42-region-terminology`      | Planned |
| [43 Interface review](#43-interface-review)                                                                         | `step/43-interface-review`        | Planned |
| [44 Quality review and refactor](#44-quality-review-and-refactor)                                                   | `step/44-quality-review`          | Planned |
| [45 CI store upload](#45-ci-store-upload)                                                                           | `step/45-ci-store-upload`         | Planned |
| [46 Landing page](#46-landing-page)                                                                                 | `step/46-landing-page`            | Planned |

## 00 Bootstrap

Agent setup shared by Cursor and Claude Code, this roadmap, and the workflow rules. No extension code.

**Acceptance**

- `AGENTS.md` is the source of truth. `CLAUDE.md` imports it.
- `.cursor/rules/` covers workflow, the extension, the Pixiv DOM, and tests.
- `.claude/skills/` contains `start-step`, `finish-step`, and `write-adr`. `.cursor/skills` is a symlink to that directory.
- `.claude/settings.json` allowlists `pnpm` lint, test, build, typecheck, and e2e, plus read-only git inspection and `git add` / `git commit`.
- `docs/WORKFLOW.md`, `docs/ARCHITECTURE.md`, `docs/adr/0000-template.md`, and `docs/steps/TEMPLATE.md` exist.
- Two commits on `main`: `chore: init repo` and `docs: add agent harness, roadmap and workflow rules`. No product code.

## 01 Extension scaffold

WXT, React, TypeScript, and Tailwind. ESLint, Prettier, Vitest, and Playwright. CI runs lint, typecheck, test, both builds, and the Chromium smoke test.

**Acceptance**

- `pnpm dev` and `pnpm dev:firefox` load a popup that renders.
- `pnpm build` writes `.output/chrome-mv3`. `pnpm build:firefox` writes `.output/firefox-mv2`.
- `pnpm lint`, `pnpm typecheck`, and `pnpm test` pass. `pnpm e2e` runs and exits 0 (an empty or smoke test is enough).
- A workflow file runs those checks. It does not call Pixiv.
- The toolchain is recorded in [ADR 0001](adr/0001-extension-toolchain.md).

## 02 Settings and modes

Popup controls: Translation, Study, Disabled, and a preferred language. Persist them with WXT storage. The content script applies mode changes without a browser restart. Storage and the content-script match are recorded in [ADR 0002](adr/0002-settings-storage.md).

**Acceptance**

- Reloading the popup shows the last mode and language.
- In Disabled mode the content script does not edit the DOM and does not fetch translations.
- Switching mode is visible to the content script in the same tab (a log or a `data-pixiv-lingo-mode` marker is enough until the overlay exists).
- Unit test the storage keys and the default (Disabled, English).

## 03 Pixiv page detection

Recognize an artwork page across SPA navigations and track the images the overlay will cover.

**Acceptance**

- Detect `pixiv.net/*/artworks/:id` on load, `pushState` / `replaceState`, and back/forward. Leaving an artwork clears the current id.
- Collect `i.pximg.net` images, including later pages revealed by "show all".
- Follow resize, scroll, and lazy-loaded images with a geometry helper tested without a live network.
- Playwright covers a saved single-image fixture and a saved multi-page fixture. No request to live Pixiv.

## 04 Data model and mock provider

Types and a fake source so translation and study UI can be built before a backend exists.

**Acceptance**

- Types exist for `TextRegion` (normalized 0..1 box plus page index), `TranslationCandidate` (text, language, score, author), and `Token`.
- `TranslationProvider` exposes `getRegions`, `getTranslations`, `submit`, `rate`, and `getKnowledge`, as in [ARCHITECTURE.md](ARCHITECTURE.md).
- `MockProvider` serves at least two fixture posts, one of them multi-page, with two languages on at least one region.
- Unit tests cover a missing illust, language fallback data, and score order. `submit` and `rate` may no-op, but they must not throw.

## 05 Overlay rendering

Draw the regions and keep them stuck to the images.

**Acceptance**

- Regions render inside a shadow root over the artwork images.
- Boxes stay aligned across resize and scroll. Geometry is unit-tested from normalized coordinates.
- A debug toggle outlines every region with its id.
- Disabled mode still draws nothing.

## 06 Translation mode

Reading translations on top of the image. Language choice is an ordered list, not a single preferred language. See [ADR 0003](adr/0003-language-priority-and-votes.md).

**Acceptance**

- The popup lets the user select one or more languages and put them in priority order. At least one language stays selected. The default is English.
- Hover shows the highest-scored translation in the first listed language that has one. If none of the listed languages has a translation, say the translation is unavailable and show the original. English is not a special fallback.
- Click opens the original, the details of the shown translation, and every other translation. Languages the user selected come first, in priority order. Every other language comes after that. Inside each language, candidates are sorted by score descending. Each candidate shows a language tag.
- The user can rate a candidate up or down, change the vote, or clear it. Votes stay in local storage and do not leave the browser. Display order still follows the provider score until step 11.
- Study mode is unchanged (no hover text, no click panel). Fixtures drive the tests.

## 07 Study mode

A first minigame on the same regions.

**Acceptance**

- Hover does not reveal the translation. Click opens the word-order game.
- The bank contains the translation's words plus similar distractors, shuffled. Tapping appends a word. Checking marks the sentence right or wrong and does not require the network.
- `Minigame`, tokenization, and distractor choice sit behind interfaces another game can implement later.
- Unit tests cover order checking, distractors that are not copies of the answer, and an empty translation.

## 08 Backend decision

An ADR only. No application code, no SDK, no account. The comparison is [ADR 0004](adr/0004-backend-and-sign-in.md). The user accepted Cloudflare Workers with D1 and email one-time codes on 2026-12-20.

**Acceptance**

- `docs/adr/` compares at least Supabase, Firebase, and Cloudflare Workers with D1, plus how the user would sign in.
- Status stays **Proposed** until you explicitly choose. The agent does not mark it **Accepted**.
- Step 09 does not start before that acceptance.

## 09 Backend and RemoteProvider

Read path only, after step 08 is **Accepted**. [ADR 0004](adr/0004-backend-and-sign-in.md) chooses Cloudflare Workers with D1 and email one-time codes. Signed-out users may read. Writes need a signed-in user. The API contract, sessions, and mock/remote setting are [ADR 0005](adr/0005-remote-api-and-sessions.md).

**Acceptance**

- Schema covers regions, candidates, and the signed-in user. No write API beyond what auth requires.
- The popup can sign in and sign out.
- `RemoteProvider.getRegions` and `getTranslations` hit that backend. A setting switches mock and remote.
- Credentials stay in extension storage, never in the repo.

## 10 Submit translations

A user can draw a new region and submit its original text, then add a translation to that region or to an existing one. See [ADR 0006](adr/0006-submissions-and-moderation-flags.md).

**Acceptance**

- On an artwork in Translation or Study, an **Add region** button arms draw mode. The user drags a rectangle inside one artwork image. Escape cancels. A rectangle smaller than 8 px on a side is ignored. The box is clamped to that image and stored as 0..1 coordinates for that page.
- A new region requires the original Japanese text. The new-region form does not ask for a translation. After the region is added, the user can submit a translation for it.
- Original and translation text may contain line breaks. The submit fields accept them, and the overlay shows them.
- The Translation click panel and the Study panel each offer **Add translation** for an existing region. That form never edits the original. In Study it does not reveal other translations.
- The new-region form stays attached to the drawn box while the page scrolls or the artwork image moves.
- The language picker offers `en`, `es`, and `pt` and defaults to the first preferred language.
- Submission goes through `TranslationProvider.submit`. On success the content script refetches from the provider, and the new region or candidate appears without a page reload.
- Mock stores submissions in `local:mockSubmissions` and merges them into mock reads. Mock does not require sign-in.
- Remote submit requires a signed-in user. A signed-out user is told to sign in from the popup.
- The client computes moderation flags (`long_text`, `no_translation`, `duplicate`). The server validates the list, drops unknown values, and stores it. Flags are not returned on reads. Moderation is step 12.
- Disabled mode still does nothing.

## 11 Ratings and ranking

Votes stick and change order. See [ADR 0007](adr/0007-votes-and-ranking.md).

**Acceptance**

- One vote per user per candidate, changeable.
- Score is a documented function of votes (record it in the step guide). The click panel orders by that score.
- A unit test covers a tie and a changed vote.

## 12 Moderation

Authors can remove their own submissions. Moderators can remove any region or translation and can stop a user from submitting. Record roles, deletion, and restrictions in [ADR 0008](adr/0008-roles-deletion-and-restrictions.md).

**Acceptance**

- `users` gets a `role` column (`user` by default, or `moderator`). There is no UI for promoting anyone. The step guide gives the `wrangler d1 execute` command that makes a user a moderator. The session response includes the user's id and role.
- Deletion is a soft delete: `deleted_at` and `deleted_by` on regions and candidates. Reads, ranking, and votes ignore deleted rows. A `moderation_actions` table records who did what, to which target, and when.
- An author can delete their own translation candidate. An author can delete their own region only while it has no undeleted candidates from anyone. The Worker enforces both rules, and the UI only shows **Delete** when it's allowed.
- A moderator can delete any candidate, and can delete any region. Deleting a region hides all of its candidates.
- A moderator can time out a user (1 day or 7 days) or ban them, and can lift either one. A timed-out or banned user can still read and vote, but region and translation submissions get a 403 with the end time (or "permanent"). The submit form shows that message.
- The Translation click panel shows **Delete** on candidates and on the region when allowed. For moderators it also shows **Time out** and **Ban** next to each candidate's author. Study has no delete or moderator actions, and it never reveals other translations.
- `TranslationProvider` gains `deleteRegion`, `deleteCandidate`, and `restrictUser`. Mock can delete items in `local:mockSubmissions`, which it treats as the local user's own. Moderator actions are remote only.
- Worker tests cover: an author deleting their own candidate, an author blocked from deleting a region that has a candidate, a non-moderator blocked from moderator routes, a timed-out user rejected on submit and accepted once the timeout ends, and deleted rows missing from reads.
- Disabled mode still does nothing.

## 13 Mail provider and sign-in decision

An ADR only, like step 08. No application code, no SDK, no account. Sign-in codes cannot reach a real inbox until a provider is chosen. There is no owned domain today. The comparison is [ADR 0009](adr/0009-mail-provider.md).

On 2026-12-21, in the step 13 review, every mail provider and buying a domain were rejected for now. [ADR 0009](adr/0009-mail-provider.md) is **Accepted**: sign-in becomes a username and password, sign-up still requires an unverified email, and an operator resets a forgotten password. Email sign-in stays a future enhancement. Step 14 implements that choice.

**Acceptance**

- `docs/adr/` compares Resend, Cloudflare Email Service, Amazon SES, and Postmark. For each one, cover the free tier, how a Worker calls it (HTTP or a binding), and what it needs without an owned domain.
- If every reliable option needs a verified domain, the ADR says so, and buying one becomes part of the decision.
- Status stays **Proposed** until you explicitly choose. The agent does not mark it **Accepted**.
- Step 14 does not start before that acceptance.

## 14 Username and password sign-in

Replace email one-time codes with username and password sign-in, as chosen in [ADR 0009](adr/0009-mail-provider.md). Sign-up still collects an email address. No mail is sent. Branch: `step/14-password-sign-in`.

**Acceptance**

- A migration adds `users.username`: unique, case-insensitive, required, 3 to 32 characters of `[a-z0-9_]`. It adds a required `users.password_hash`. It deletes every existing account, because none of them can sign in, and it drops the `login_codes` table.
- Email stays required, trimmed, lowercased, and unverified. It is unique. Sign-up returns `email_taken` when the address is already used. An unconfirmed address can be claimed by the first person who signs up with it. Confirmation stays a future enhancement. See [ADR 0010](adr/0010-password-sign-in.md).
- Password hashing is PBKDF2-SHA256 through Web Crypto, with a per-user salt. The iteration count is stored with the hash. No new dependency. A password is 6 to 128 characters. This account is not a high-value secret.
- `POST /v1/auth/sign-up` takes `{ username, email, password }` and returns a session. `POST /v1/auth/sign-in` takes `{ username, password }`. Both replace `/v1/auth/code` and `/v1/auth/verify`.
- Wrong credentials return a generic `invalid_credentials`. After 5 failed sign-ins, the username is locked for 15 minutes.
- Sessions are unchanged. The session payload gains `username`.
- Remove `MailSender`, `MAIL_SENDER`, and the `mail_unavailable` error from the Worker, the popup, and the tests.
- The popup Account section has sign-in and sign-up forms. `local:pendingSignIn` is removed. The session stores `username` and keeps `email`.
- A script prints the SQL for a new password hash. The step guide gives the `wrangler d1 execute` command that applies it.
- Existing accounts are deleted. Deployed environments never had working sign-in. Seed voters are recreated with a username and a password hash that is not a sign-in password.
- [ADR 0010](adr/0010-password-sign-in.md) records the API contract and the hashing parameters, and supersedes the auth parts of [ADR 0005](adr/0005-remote-api-and-sessions.md).
- Worker tests cover sign-up, a duplicate username, a wrong password, lockout and expiry, sign-in, session, and sign-out.

## 15 Remote-only builds

Production builds always talk to the Worker. Mock stays available for unit tests, e2e, and local review through a compile-time flag. [ADR 0011](adr/0011-remote-only-builds.md) supersedes the mock/remote setting in [ADR 0005](adr/0005-remote-api-and-sessions.md).

**Acceptance**

- `pnpm build` and `pnpm build:firefox` fail when `WXT_API_BASE_URL` is unset.
- `src/lib/provider/select.ts` picks `MockProvider` only when a compile-time flag (for example `WXT_USE_MOCK`) is on, so `MockProvider` and the fixtures are left out of production bundles.
- Unit tests and e2e, including `e2e/submit.spec.ts`, keep using mock through that flag.
- The `providerSource` storage item and the popup **Data source** fieldset are gone.
- A check confirms that `.output/chrome-mv3` and `.output/firefox-mv2` contain no fixture marker.
- The stack note in `AGENTS.md` matches the new default.

## 16 Popup redesign

The popup is easier to scan. Languages are an ordered list the user can search, add, reorder, and remove. Region boxes stay visible without a debug toggle. The popup and the overlay share one style guide.

**Acceptance**

- [docs/STYLEGUIDE.md](STYLEGUIDE.md) defines color tokens, type scale, spacing, radius, shadow, focus ring, and component states for the popup, the tooltip, the Translation, Study, and submit panels, the Add region button, region outlines, and the drawing preview. Later pages, such as the step 21 profile, use the same guide.
- Light and dark token sets follow `prefers-color-scheme`. Both surfaces use them. Tokens live in `src/styles/theme.css`, imported by the popup CSS and the overlay CSS. No surface hard-codes a hex value.
- Text meets WCAG AA contrast in both schemes. Every interactive element has a visible `:focus-visible` ring.
- The popup has a header and three sections: Mode, Languages, and Account. Mode is a three-option segmented control that remains a radio group.
- Languages is an ordered list. Each row shows its priority number, the language's own name with the English name below it, a drag handle, and a Remove button. Display names start with a capital letter. A dragged row shifts slightly right and moves vertically within the list. The drag handle also moves the row with Arrow Up and Arrow Down. A search box (combobox plus listbox) adds a language from a shared catalogue, using names from `Intl.DisplayNames`. Search matches the native name, the English name, or the code. Enter or a click adds the language at the end. Arrow keys move through the results. At least one language stays. The default is English. Drag uses native pointer events. Rows stay within the popup width.
- The same catalogue replaces the fixed `en` / `es` / `pt` list in `src/lib/storage.ts`, feeds the submit-form picker, and drives Worker language validation. `src/lib/languages.ts` has no imports, lists about 40 base language codes, and leaves out `ja`. A stored code outside the catalogue is dropped when read. The submit picker offers the user's own languages first, then the rest of the catalogue, and still defaults to the first preferred language.
- The Debug overlay toggle and the `debugOverlay` storage item are gone.
- In Translation and Study, every region draws a visible outline that gets stronger on hover or focus, with no ids. Regions are keyboard reachable. Disabled mode still draws nothing.
- Candidate cards, pagination, and errors inside the card that caused them stay in step 17.

## 17 Region panel polish

The Translation click panel stays readable when a region has many candidates. Errors sit next to the action that caused them. Vote controls, Study controls, and language chips are easier to tell apart.

**Acceptance**

- Each candidate in `TranslationPanel.tsx` is a separated card showing the language chip, author, and score.
- Pagination shows a fixed page size of 3 candidates, with Previous and Next buttons and "Page x of y". The shown translation is always first on page 1. The step 06 ordering is kept. The pager appears only when there is more than one page.
- Vote, delete, moderator, and sign-in errors appear inside the card that triggered them, not at the top of the panel. A region-delete error appears under the panel header.
- Vote buttons sit in a footer row on the card. They are thumbs-up and thumbs-down icon buttons, and each one shows its count. The labels "Up" and "Down" are gone. The separate `+up −down` text leaves the author line. A pressed vote uses the accent fill. The accessible names stay "Upvote" and "Downvote".
- In Study, word tiles, the answer area, and the action buttons look different from each other. The answer area is a dashed drop zone with a placeholder. Visible labels mark "Your sentence" and "Word bank". **Check** is the primary action. **Clear** and **Show answer** are secondary. **Close** is a ghost icon button. **Add translation** sits in a separated footer.
- The language chip uses its own tokens so the pill stays visible in the light theme, with AA contrast for the text. Popup language rows are unchanged.
- Panel buttons use the shared `.pl-button` variants from [docs/STYLEGUIDE.md](STYLEGUIDE.md). Surfaces do not hard-code hex colors.
- Study mode still never reveals other translations.
- The default mode is Translation. A fresh profile, and an unknown stored mode, start in Translation.

## 18 Correctness and security fixes

Close the races, cached failures, and security gaps found in the quality review. Each fix gets a regression test. No structural refactor beyond what a fix needs.

**Acceptance**

- `submitDraft`, `deleteRegion`, `deleteCandidate`, and `restrictUser` capture the current artwork before every `await` and stop if the user has navigated away. A late response cannot cancel the next artwork's region load. `loadTranslations` takes the illust id as an argument instead of reading the current id. Region loads and translation loads use separate generation counters.
- Overlapping votes on the same candidate keep a per-candidate request sequence. A stale response is ignored. A failed request rolls back only that request. A successful vote clears the pending entry so later reads use the server `myVote`.
- `requestRegions` and `requestTranslations` return a `Result`. A failed read is not cached as an empty list. `handleMessage` catches remote read errors and returns an `unavailable` code.
- The detector poll only re-scans images when `location.href` changes. Image changes still come from the MutationObserver.
- The Study tokenizer uses `Intl.Segmenter` with word granularity, so a language without spaces is split into words. A puzzle with fewer than 2 tokens is not offered.
- The background accepts `auth*` messages only from extension pages (`sender.tab` is undefined and `sender.url` is under `runtime.getURL('')`). Session replies that cross the message boundary omit the token.
- `session:accountDraft` no longer stores `password` or `confirmPassword`.
- Sign-in lockout counts the attempt in one `INSERT ... ON CONFLICT DO UPDATE ... RETURNING` statement before the password check, so concurrent guesses cannot bypass the lock or lose increments.
- `handleRequest` catches thrown errors. A malformed path returns JSON `bad_request`. Any other thrown error returns JSON `internal`. Both responses pass through `withCors`.
- Moderation updates and their audit inserts run in one `DB.batch`. The audit row is written only when the update changed a row. An author's region delete is one conditional `UPDATE ... AND NOT EXISTS (...)` and returns 409 when nothing changed.
- A migration adds `vote_writes(user_id, at)` with an index. Every vote write, including a clear, inserts a row in the same batch as the vote. The hourly limit counts those rows.
- The password-reset script also emits `DELETE FROM sessions` for that user. A migration adds an index on `sessions(user_id)`.
- Disabled mode still does nothing.

## 19 Client refactor

Split the two largest client files, share the duplicated guards, and make the overlay panels keyboard-usable. Existing unit and e2e tests stay green. Pure modules get new tests.

**Acceptance**

- `src/content/index.ts` is wiring only. State lives in `content/controller.ts`. Detector, tracker, and overlay for one artwork live in `content/page-session.ts` with an `AbortController`. Async actions live in `content/actions/`. A pure `toOverlayProps` and one stable `handlers` object live in `content/view-model.ts`.
- Overlay interaction is a discriminated union. One `resetPage()` clears it. Locked candidates are derived with `isOwnAuthor`. The mock author id is the exported `MOCK_AUTHOR_ID` constant. State updates replace objects instead of mutating them.
- Scroll and resize frames reuse the same handler identities. `RegionHotspot` is memoized. Overlay document listeners are not re-attached every frame.
- `src/lib/messages.ts` is split into `messages/protocol.ts`, `messages/guards.ts`, `messages/router.ts`, and `messages/client.ts`. Providers return `Result<T, Code>`. Error codes are `as const` arrays, and the type and the guard are derived from each array.
- `src/lib/guards.ts` holds `isRecord`, `parseNormalizedBox`, `parseRole`, `oneOf`, and one `parseSession`. Storage, auth, the remote provider, and the message guards use it.
- The remote submit parser branches on `draft.kind`. `select.ts` memoizes `RemoteProvider`. A 403 that is not a restriction maps to `forbidden`.
- Storage keys live in one `KEYS` object. The legacy `preferredLanguage` key is migrated once through WXT item versioning, then `languageItem` is removed. Unused exports (`scoreFromVotes`, `hasApi`) are gone.
- The popup Account section uses a `useAccount()` reducer. `UsernameField` and `PasswordField` are shared. Language reordering writes to storage on `pointerup` only. The account draft is restored once.
- Translation, Study, and submit panels share `PanelShell` and a pure `panelPosition()` in `src/content/geometry.ts`. Opening a panel moves focus into it. Closing returns focus to the region. Results and errors use live regions. `DrawLayer` handles `pointercancel`. Study helpers share `study/random.ts`.
- ESLint uses `recommendedTypeChecked` and `consistent-type-assertions`. The `as` casts it flags are fixed.
- Disabled mode still does nothing.

## 20 Worker hardening

Share helpers and constants with the client, resolve auth once per request, and close the remaining response and cleanup gaps. No new product behavior.

**Acceptance**

- `worker/src/http.ts` holds `readJsonBody`, `isRecord`, `nowIso`, and `methodNotAllowed`. The Worker imports `ROLES`, `RESTRICTION_KINDS`, `MODERATION_FLAGS`, and `parseNormalizedBox` from `src/lib`.
- A route table declares `auth: 'none' | 'user' | 'moderator'` for each route. The router resolves the user once. `findUser` is one session-join-user query.
- `toRegion` and `toCandidate` use `satisfies TextRegion` and `satisfies TranslationCandidate`.
- Translations for an unknown region return 404. `createTranslation` returns `{ regionId, candidateId }`. The no-op downvotes map in `regions.ts` is gone. `/v1/auth/session` returns the extended `expiresAt`.
- The server computes `no_translation` and `long_text`, using the 300-character limit from `src/lib/moderation.ts`, and merges them with the client's flags. [ADR 0006](adr/0006-submissions-and-moderation-flags.md) gets an addendum.
- A scheduled cron trigger deletes expired sessions and stale `sign_in_failures` rows. [ADR 0005](adr/0005-remote-api-and-sessions.md) gets an addendum.
- `username` and `password_hash` types are no longer nullable. The top-level Worker name in `wrangler.toml` is `pixiv-lingo-api-dev`.
- Worker tests cover session expiry and extension, audit rows for restrict, lift, and author delete, and a malformed path.

## 21 User profiles

A profile page is visible only to that user and to moderators. Moderator timeout, ban, and lift move off the Translation panel. The profile shows the username. Step 22 adds the display name and edits it on this page.

**Acceptance**

- A new unlisted extension page, `profile.html`, opens in a tab.
- `GET /users/:id/profile` returns 403 unless the caller is that user or a moderator. The response has the username, join date, counts of regions and translations, and a recent-activity list that links to artworks.
- The popup links to **My profile**. For moderators, the author name in the panel opens that user's profile.
- The time out, ban, and lift actions move from the panel to the profile, which also shows the current restriction.
- [ADR 0008](adr/0008-roles-deletion-and-restrictions.md) gets an addendum for the new placement of those actions.
- Study still has no delete or moderator actions.

## 22 Display names

A signed-in user can pick a public display name. Until they do, translations show the username. The name is edited on the profile page from step 21.

**Acceptance**

- A migration adds a unique `display_name` to `users`, with length and character-set rules.
- The username is the default display name until the user chooses another.
- The profile page lets the user set that name. Submitting is allowed before they do.
- Reads return the author's display name, or the username when none is set, instead of the raw `authorId`. The panel shows that name.
- Changing a name is rate limited, or added as a follow-up. The step decides which.
- This step rate-limits changes to 5 per user per rolling hour.

## 23 Extension icon

The extension has an icon in the toolbar, the store listing, and the popup. Step 24 packages those icons into the tester builds.

**Acceptance**

- An SVG source and PNG sizes 16, 32, 48, and 128, wired through WXT.
- The popup header uses the same icon.

## 24 Test builds

Limited tester packages for Chrome and Firefox. No new product behavior. Icons come from step 23. The privacy policy lives in the repo until the landing page republishes it. Distribution choices are [ADR 0012](adr/0012-test-distribution.md).

**Acceptance**

- The extension version comes from `package.json`. This step sets it to `0.1.0`. WXT copies that value into both manifests.
- `WXT_RELEASE_CHANNEL=beta` is a compile-time flag. A beta build names the extension `PixivLingo BETA` and adds `THIS EXTENSION IS FOR BETA TESTING` to the description. Output goes to `.output/chrome-mv3-beta` and `.output/firefox-mv2-beta`, so a beta build does not overwrite a production folder.
- `pnpm build:beta`, `pnpm build:beta:firefox`, `pnpm zip:beta`, and `pnpm zip:beta:firefox` exist. Beta builds fail when `WXT_API_BASE_URL` is unset, the same as production builds.
- The Firefox manifest sets `browser_specific_settings.gecko`: an add-on id (a different id for beta than for the future public listing), `strict_min_version`, and `data_collection_permissions` that match what the extension sends.
- `pnpm check:bundle` also fails when a beta output folder contains the fixture marker. Unit tests cover the beta name, description, and output folder.
- Beta builds talk to the staging Worker. The step guide covers deploying and migrating that Worker. Release instructions do not use the local `http://localhost:8787` default.
- [docs/PRIVACY.md](PRIVACY.md) matches what the extension stores and sends, including the stored email address, password hashes, and display names. Chrome uses the GitHub URL of that file. The repository must be public for that URL to open.
- [docs/STORE.md](STORE.md) has the short and long store descriptions, the single-purpose statement, permission justifications, Chrome data-use disclosures, Firefox data-collection answers, and the fields still pasted in by hand.
- The step guide lists the Chrome private-listing upload and the Firefox unlisted signing. Chrome testers install from the private store URL. Firefox testers install a signed `.xpi` and reinstall each new version. Each new tester build needs a higher version number.

## 25 Region edits and panel placement

Moderators can correct a region's original text. The Translation panel keeps Close in place when that text is long. Tooltips and panels flip above or to the left of a region when there is not enough room below or to the right.

**Acceptance**

- A signed-in moderator can edit a region's original text from the Translation panel. **Edit** opens a textarea with **Save** and **Cancel**. Save stays disabled while the text is empty or unchanged. Escape cancels the edit. Authors and other users do not see **Edit**.
- `PUT /v1/regions/:id/original` accepts `{ original }` from a moderator. Anyone else gets `403 forbidden`. A missing or deleted region gets `404`. Empty or over-long text gets `400`. The Worker writes an `edit_region` row to `moderation_actions`. Migration `0008` rebuilds that table so the action CHECK constraint accepts the new value.
- `TranslationProvider`, Mock, Remote, and the content-script messages gain `editRegion`. Mock updates the in-memory region. Moderator tools stay remote-only, matching delete.
- The Translation panel header holds the original text, then moderator **Edit** and **Delete**, then **Close**. A long original widens the panel up to 420px, then wraps, so Close stays at the top right.
- `panelPosition` takes the panel size and the viewport. The panel or tooltip sits below the region when it fits, otherwise above. It aligns to the region's left edge when it fits, otherwise to the right edge, then clamps to the viewport padding. Study, submit, and hover use the same placement.
- Unit tests cover the Worker edit route, Mock and Remote `editRegion`, the message guard, moderator-only Edit UI, and the placement cases. Playwright covers a panel near the bottom of the viewport flipping above the region.

## 26 Preload hover translations

Opening an artwork currently loads regions, then each hover or click fetches that region's translations. A page with N regions can make 1 + N reads. The regions request should also return the top translation in each of the user's languages, so hover can show the tooltip with no extra request. Clicking a region still loads the full candidate list.

**Acceptance**

- `GET /v1/illusts/:id/regions?languages=` returns each region with `previews`: at most one `{ id, language, text }` per requested catalogue language, the top-ranked non-deleted candidate in that language. Unknown and duplicate codes are ignored. Without the parameter, the response stays as it is now, with no `previews` field.
- `TranslationProvider.getRegions`, Mock, Remote, and the `getRegions` message take the user's languages. Remote sends `?languages=`. Mock builds previews from the same ranked candidates as `getTranslations`.
- In Translation, hover shows the tooltip from `previews` and does not send `getTranslations`. Click still loads the full list. If a region has no `previews` (an older Worker), hover still fetches translations.
- Changing the language list reloads regions for the current artwork so the previews match. Study still loads translations on click.
- Unit tests cover the Worker previews, Mock and Remote `getRegions`, the message guard, hover without a translation request, the tooltip from previews, and a language-list reload. Playwright still shows the hover translation on the mock build.

## 27 README and license

A `README.md` and a `LICENSE` so the public repository can be cloned, built, and understood. The agent does not pick a license.

**Acceptance**

- `README.md` has the pitch, install steps for testers, a development quickstart, and links to `docs/`.
- You choose the license when this step starts. The agent does not pick one.
- A `LICENSE` file is added, and `package.json` gets its `license` field.
- Firefox source zips include `README.md` and `LICENSE`.

## 28 Deploy environments decision

An ADR only, like steps 08 and 13. No application code, no SDK, no account. It records which branch, tag, or manual trigger deploys the Worker and runs migrations for staging and for production, and which Worker each build channel (dev, beta, public) talks to. It also decides whether beta testers use production from the start. That choice decides whether staging data must later be copied to production. The comparison is [ADR 0013](adr/0013-deploy-environments.md).

On 2026-12-26, in the step 28 review, the user accepted the recommendation. [ADR 0013](adr/0013-deploy-environments.md) is **Accepted**: staging deploys on every push to `main` after CI, production deploys on a `v*` tag that matches `package.json` through a protected GitHub environment, and beta and public builds talk to the production Worker. Testers use production from the start, so staging data is not copied later. Step 29 implements that choice.

**Acceptance**

- `docs/adr/` compares the deploy triggers for staging and production, and the Worker each build channel talks to.
- The ADR decides whether beta testers use production from the start.
- Status stays **Proposed** until you explicitly choose. The agent does not mark it **Accepted**.
- Step 29 does not start before that acceptance.
- [docs/WORKFLOW.md](WORKFLOW.md) records the chosen triggers and channels.

## 29 CI deploys Worker and migrations

Implements the decision from step 28. GitHub Actions applies D1 migrations and deploys the Worker. Later steps add migrations, so this pipeline is in place before those steps.

**Acceptance**

- A GitHub Actions workflow runs `wrangler d1 migrations apply` and then `wrangler deploy` for each environment, following the step 28 triggers.
- Migrations always run before the deploy.
- The Cloudflare token lives in GitHub secrets. Production goes through a protected GitHub environment.
- A dry-run or plan job runs on pull requests and does not deploy.
- The workflow does not call Pixiv.

## 30 Region owner edits

Adding and editing a region use one editor: a persistent draw layer, eight handles, and the original-text form. The author of a region can edit its placement, size, and original text until it has a translation. Moderators can always edit. This step replaces the follow-up "Resizing or moving a drawn box after it is submitted."

**Acceptance**

- **Add region** opens the draw layer. After the first draw, the layer stays open, the box shows eight handles, and the original-text form appears. Redrawing, moving, or resizing hides the form until the gesture ends. Submitting the text closes the editor.
- **Edit** on a region opens the same editor with the current box and original text. Save sends the changed text, box, or both. Escape or Cancel restores the previous region.
- Handles move and resize a region. The box is clamped to its image and stored as 0..1 coordinates for that page. A rectangle smaller than 8 px on a side is ignored.
- The author of a region can edit its placement, size, and original text until the region has a non-deleted translation. After that, the author cannot edit.
- A moderator can always edit a region's placement, size, and original text.
- `PATCH /v1/regions/:id` accepts `{ original?, box? }` and replaces `PUT /v1/regions/:id/original`. The Worker enforces the author rule with a conditional `UPDATE ... AND NOT EXISTS`, the same pattern as author delete. A missing or deleted region gets `404`. Anyone else gets `403 forbidden`. Empty or over-long original text, or an invalid box, gets `400`.
- The Worker writes an `edit_region` row to `moderation_actions`. No migration is required, because that action already exists.
- `TranslationProvider`, Mock, Remote, and the content-script messages send the region changes. Mock updates the in-memory region.
- Unit tests cover the Worker route, Mock and Remote, the message guard, and the author and moderator UI. Playwright covers redrawing, resizing, and editing a region on a fixture.
- Disabled mode still does nothing.

## 31 Reports and moderation page

A signed-in user can flag a translation or suggest a region edit from the Translation panel. Moderators review those reports on `moderation.html`.

**Acceptance**

- In Translation, a signed-in user can flag a translation candidate with a reason: `wrong`, `offensive`, `spam`, or `other`. The note is optional, up to 500 characters, and required for `other`.
- A signed-in user can suggest an edit to a region, with an optional note. A suggestion covers everything the step 30 editor can change: the original text, the box position, and the box size. **Suggest edit** opens the same editor, with the draw layer, eight handles, and the original-text form, prefilled with the current region. **Send** submits only the fields that changed and is disabled when nothing changed. Escape or **Cancel** restores the region. Validation matches `PATCH /v1/regions/:id`: text is 1 to 2000 characters, and the box is a valid 0..1 box clamped to its image, at least 8 px on each side.
- **Report** is not shown on the user's own candidates. **Suggest edit** is shown only when the user cannot edit the region directly. Moderators see neither, because they can act directly.
- Study gets no report UI and still never reveals other translations.
- A user can have one open report per target. A second one gets `409 already_reported`. Restricted users get `403 restricted`. The limit is 40 reports per user per rolling hour. Over the limit gets `429 rate_limited`. This counts rows in the `reports` table, so no new event table is needed. A deleted or missing target gets `404`. A signed-out user is told to sign in from the popup.
- A new unlisted extension page, `moderation.html`, has two tabs: **Reports** and **Log**. The popup shows a **Moderation** link next to **My profile** only when `canModerate` is true. The Worker returns `403` to anyone who is not a moderator. Mock builds show a "remote only" message.
- The Reports tab lists open reports, oldest first, paginated on the Worker with a cursor. The page size is 20. Each card is titled **Translation report** or **Region edit**, with labeled Reason, Reporter, author, Artwork, and time. For a translation report, the card shows Original next to Reported translation, with the language chip. For a region-edit report, the card shows Current original next to Suggested original when the text changed. Each card shows the artwork page image under Region, with the current box drawn dashed. When the box changed, the suggested box is drawn solid, and the coordinates are shown as percentages. The note is labeled Note. The Worker still stores no image bytes. A target that was deleted elsewhere is labeled as deleted.
- **Dismiss** and **Mark as resolved** work on any report. **Delete translation** soft-deletes the candidate and resolves every open report on it. **Apply edit** writes the suggested text, box, or both through the same code as the moderator region edit, and marks the report applied. If the region changed after the suggestion, the suggestion still replaces only the fields it contains.
- Each action is one `DB.batch` and writes `moderation_actions` rows: `dismiss_report`, `resolve_report`, or `apply_report` on target type `report`, plus `delete_candidate` or `edit_region` on the target when the action changes it.
- The Log tab lists `moderation_actions` newest first, paginated, with the actor, action, target, `until`, and time. Region and candidate targets link to their artwork, user targets link to the profile, and report targets show the report kind.
- Time out, ban, and lift stay on the profile page.
- [ADR 0008](adr/0008-roles-deletion-and-restrictions.md) gets a reports addendum. [ADR 0014](adr/0014-moderation-image-preview.md) records the moderation image preview. [docs/PRIVACY.md](PRIVACY.md) mentions the stored reports.
- Worker tests cover creating a report, a duplicate, a restricted user, the rate limit, a non-moderator blocked from the queue and the log, each resolution action with its audit rows, applying a suggested edit with text only, box only, and both, an empty suggestion rejected, and the log pagination. Unit tests cover the message guards, Remote, the panel buttons, the editor in suggest mode, the box diagram, and the page. Playwright covers the report form and a suggested edit that resizes the box and changes the text, both on the mock build.

## 32 Translation requests

A signed-in user can ask for an artwork to be translated into a chosen language. The count feeds the Browse page in step 33.

**Acceptance**

- A signed-in user can request that an artwork be translated, once per user per artwork. The request names a catalogue language. Asking again in another language moves the request.
- Clicking **Request translation** opens a language picker. The Add-region area shows the request count for the user's request language, or for the primary language when they have no request. After a request, the counter switches to the selected language.
- A migration adds the table. Worker routes and `TranslationProvider` methods cover the request, the language, and the count. Mock stores requests locally.
- A signed-out user is told to sign in from the popup.
- Unit tests cover the request, a second action that clears the request, a language change that moves the count, and the count.
- Disabled mode still does nothing.

## 33 Browse page

A new unlisted extension page lists posts that have translations, requested posts sorted by request count, recent translations, and untranslated regions. Entries show a thumbnail resolved at view time from Pixiv.

**Acceptance**

- A new unlisted extension page, like `profile.html`, opens from the popup.
- The page searches and filters posts that have translations, filtered by language. A **Requested** tab lists artworks with open requests in the selected language, most requests first. Each requested entry shows the count and whether that language already has translations. It shows a list of recent translations and a list of untranslated regions, which works as a queue for translators.
- Lists are paginated on the Worker.
- Each entry shows the title, the artist name, an R-18 label when it applies, a link to the artwork, and a thumbnail. The thumbnail is resolved at view time from Pixiv's pages list with cookies omitted, using the existing Referer rule. The Worker stores no image URL and no image bytes, and nothing is re-hosted.
- R-18 artworks never load a thumbnail. The entry still shows the R-18 label and a placeholder.
- The thumbnail opens the artwork page. The artist name opens the artist page when the artist id was saved.
- The content script saves the title, artist name, artist id, and R-18 status from the artwork page DOM when a region is added or a request is made. It makes no extra requests to Pixiv. A migration adds a `posts` table for that data. Posts created before this step show their id until someone opens them again.
- [docs/PRIVACY.md](PRIVACY.md) and [docs/STORE.md](STORE.md) mention the saved post metadata. [ADR 0014](adr/0014-moderation-image-preview.md) gets a Browse-thumbnails addendum.
- Unit tests cover the Worker list routes and the saved post fields. Playwright covers the Browse page on the mock build.

## 34 Translated tag on Pixiv listings

On Pixiv pages that show artwork thumbnails, the content script marks each thumbnail that has a translation, placed like Pixiv's R-18 tag.

**Acceptance**

- On search, ranking, user works, the home feed, and related works, the content script adds a small "Translated" tag to each thumbnail that has a translation. The tag can list languages or highlight the user's own languages.
- A batch endpoint takes up to N artwork ids and returns the ones with translations and their languages. The results are cached briefly, and pages that scroll in more thumbnails are batched together.
- No new permission is needed, because the content script already matches `https://www.pixiv.net/*`.
- Disabled mode draws nothing.
- Playwright uses a saved listing-page fixture. Tests never touch live Pixiv.

## 35 Public profiles and privacy

Profiles become visible to everyone, within the user's privacy settings. Step 21 kept them visible only to that user and to moderators. Shareable profile links are out of scope.

**Acceptance**

- Profiles are private by default, including existing users. The owner can make the profile public, or hide the recent activity and the translated-works list. A private profile returns `403 profile_private` to anyone who is not that user or a moderator. A public profile with activity hidden still shows the name, join date, counts, bio, and links.
- Signed-out visitors can open a public profile. `GET /v1/users/:id/profile` is optional-auth.
- The owner can set a plain-text bio, up to 300 characters and 5 lines. The bio is never turned into links, and text that contains a URL is rejected.
- The owner can add up to 20 links as one ordered list. There is no platform picker. A URL on a known platform (Pixiv, X, Bluesky, Misskey.io, YouTube, Instagram, Twitch, GitHub, pixivFANBOX, BOOTH, Skeb, Ko-fi, Patreon, Fantia, Melonbooks, FANZA) is rebuilt from a fixed `https` template. Any other host is a custom website and must be `https`, with no credentials, IP host, punycode, shortener, or lookalike brand host. The same platform may appear more than once. An exact duplicate after normalization is rejected.
- Author names in Translation panels link to the profile for every user, including signed-out viewers. Study still has no profile links.
- The profile lists the user's translated works, paginated, reusing the Browse post card and the R-18 placeholder rule.
- Moderators still see everything, including a private profile and hidden activity.
- For moderators, the profile lists the user's deleted regions and translations: the text, the artwork link, who deleted it (the author or a moderator), and when. This lets moderators spot repeat problems.
- For moderators, the profile shows that user's restriction history: each time out, ban, lift, and `clear_profile`, with the moderator, the end time, and the date. The data comes from `moderation_actions`.
- A moderator can clear another user's bio and links. The action writes a `clear_profile` row. A moderator cannot clear their own profile or another moderator's.
- A migration adds the profile columns, the links table, and the profile-change rate-limit table, and rebuilds `moderation_actions` so the CHECK constraint accepts `clear_profile`.
- [ADR 0008](adr/0008-roles-deletion-and-restrictions.md) gets an addendum. [docs/PRIVACY.md](PRIVACY.md) mentions the stored bio, links, and privacy settings.
- Unit tests cover a hidden profile, a hidden works list, a moderator still seeing a hidden profile, both moderator lists being moderator-only, link normalization for every known platform, and the custom-website checks.

## 36 Achievements and following

Automatic achievements on the profile, a separate moderator tag, and following other users and translators. The Browse page can filter to people the user follows.

**Acceptance**

- Achievements unlock automatically from contribution counts, with levels and a permanent unlock history. Nobody awards an achievement by hand. Deleting content later does not revoke an unlock.
- The moderator role appears as a profile tag, separate from achievements.
- A user can follow and unfollow other users and translators.
- The profile shows following and follower counts, which respect privacy settings.
- The Browse page gets a "From people I follow" filter.
- Migrations add the follow table and the achievement unlocks table. Unit tests cover follow, unfollow, achievement unlocks and history, and the privacy of the counts.

## 37 Rebranding

The product was named PixivLingo. The chosen name is **Popyomi**. It does not use Pixiv as part of the product name. This step replaces every current product mention of PixivLingo. Pixiv stays the name of the third-party site the extension runs on. Store listings may say the extension is for Pixiv, with an unofficial disclaimer.

Do this before the store upload and the public launch, so listings, packages, Workers, and the landing page ship under the new name. If a domain is bought for mail, buy it for the new name. No domain is bought in this step.

The slug is `popyomi`. The gecko ids are `popyomi@sparkilambda` and `popyomi-beta@sparkilambda`. The Workers are `popyomi-api-dev`, `popyomi-api-staging`, and `popyomi-api`. The D1 databases are `popyomi-local`, `popyomi-staging`, and `popyomi-production`. The GitHub repository is `sparkilambda/Popyomi`.

No beta has shipped, so existing D1 data does not need to be kept. New empty databases are created, migrations run from scratch, and the old Workers and databases are deleted after the cutover.

**Acceptance**

- The chosen name, slug, gecko ids, Worker names, D1 names, and repository name are recorded above and in the step guide. There is no owned domain.
- The chosen name does not contain Pixiv or pixiv as a product-name token.
- Every current product mention of PixivLingo, pixiv-lingo, pixivlingo, and the `pl-` style prefix is updated: extension name and description, popup, overlay host, markers, and CSS, package name, Worker and D1 names, gecko ids, store copy, privacy policy, README, AGENTS.md, architecture, CI, zip names, and the GitHub repository name.
- Historical step guides may keep the old name as a record of what shipped then. Current docs that describe the live product use the new name.
- Beta and production packages build under the new name. `pnpm lint`, `pnpm typecheck`, `pnpm test`, both production builds, and `pnpm check:bundle` pass.
- Worker URLs, `WXT_API_BASE_URL`, and GitHub secrets or variables that embed the old Worker origin are updated. Staging and production deploys use the new Worker names. Staging and production D1 databases are recreated empty under the new names, and migrations run from scratch.
- The Firefox gecko id change is documented: a new id is a new add-on, and testers reinstall.
- The GitHub repository is renamed, and README, STORE, and CI links that used the old repository URL are updated.
- A search of the tree finds no leftover product identifier, except Pixiv as the site name, historical step guides, earlier roadmap step sections, ADR addenda that name the old identifiers, and git history.
- Listing copy uses the unofficial pattern: own name, for Pixiv, not created or distributed by pixiv.

## 38 Translation edits

The author of a translation can edit its text and language while it has no votes. A moderator can always edit text and language. Authors cannot vote on their own translations, so the rule is no votes from anyone. A cleared vote does not count.

**Acceptance**

- The candidate card in the Translation panel shows **Edit** for the author while the candidate has no votes, and for a moderator at any time. **Edit** reuses the submit form: a textarea plus the language picker, with **Save** and **Cancel**. Escape cancels. Save is disabled while the text is empty or unchanged. Study gets no edit UI.
- `PATCH /v1/candidates/:id` takes `{ text?, language? }`. The no-votes rule is one conditional `UPDATE ... AND NOT EXISTS (votes)`, the same pattern as author region edit. A missing or deleted candidate returns `404`. Votes present returns `409 has_votes`. Anyone else gets `403`. Invalid text or language returns `400`. Server moderation flags are recomputed.
- A moderator edit writes an `edit_candidate` row to `moderation_actions`. A migration rebuilds that table so the CHECK constraint accepts the new value. An author edit writes no audit row, matching author region edits.
- `TranslationProvider`, Mock, Remote, and the content-script messages gain `editCandidate`.
- Unit tests cover the Worker route (author, voted, moderator, others), Mock and Remote `editCandidate`, the message guard, and the UI. Playwright edits a translation on the mock build.
- Disabled mode still does nothing.

## 39 Expanded image scroll

On Pixiv's expanded (full-size) image view, the mouse wheel over a region does not scroll the image.

**Acceptance**

- The wheel over a region, a tooltip, or the hover area scrolls the expanded view and the normal artwork page exactly as it would without the overlay.
- Click and hover on regions still work. An open panel's own scrollable content still scrolls itself.
- Playwright uses a saved expanded-view fixture, or extends the current fixture. Tests never touch live Pixiv.
- Disabled mode still does nothing.

## 40 Mail provider and domain decision

An ADR only, like steps 08, 13, and 28. No application code, no SDK, no account. It reviews [ADR 0009](adr/0009-mail-provider.md), chooses a mail provider, a registrar, and a domain for the new name, and decides the custom API domain. Step 41 does not start before that acceptance.

**Acceptance**

- Re-read vendor prices and limits, then compare Resend, Cloudflare Email Service, Amazon SES, Postmark, and Brevo again. Also choose a registrar and a domain for the new name.
- Decide on a custom API domain on that domain: a Workers custom domain or a route, how DNS is hosted (a Workers custom domain needs the zone on Cloudflare), the staging and production hostnames, and the change to `WXT_API_BASE_URL`. The Worker origin is already covered by the host-permission rule, so no extra permission ADR is needed.
- Decide the confirmation format (a code or a link), code expiry and resend throttling, and the recovery flow.
- Status stays **Proposed** until you explicitly choose. The agent does not mark it **Accepted**. You buy the domain and create the mail account yourself.
- Step 41 does not start before that acceptance.

## 41 Email confirmation, API domain, and password recovery

Implements the decision from step 40. Sign-up confirms the email before the account exists. Users can recover a forgotten password by email. Staging and production Workers serve from the custom API domain.

**Acceptance**

- Sign-up confirms the email before the account exists. The client asks for a code (or link) for `{ username, email, password }`. The Worker holds a pending sign-up and creates the user only after confirmation. An unconfirmed address can no longer be claimed, which replaces the [ADR 0010](adr/0010-password-sign-in.md) rule.
- Self-service password recovery: request a reset by email, then set a new password with the code or link. A reset revokes every session. The operator reset script stays as a fallback.
- Every request route is rate limited. The response never reveals whether an address is registered.
- A `MailSender` interface returns, with the chosen provider over `fetch`. Local and test builds print to the console. Secrets live in Wrangler and in GitHub secrets.
- Staging and production Workers serve from the custom API domain. CI, `.env.example`, the README, [docs/PRIVACY.md](PRIVACY.md), and [docs/STORE.md](STORE.md) are updated. PRIVACY names the mail processor.
- Existing accounts are deleted, because none have a confirmed email. Data wipes are still allowed until step 44.
- An ADR records the API contract. It supersedes the matching parts of [ADR 0010](adr/0010-password-sign-in.md).
- The popup Account section has confirm-code and forgot-password forms.
- Worker tests cover the pending sign-up, a wrong or expired code, resend throttling, reset, and session revocation.

## 42 Region terminology

User-facing text stops calling a drawn box a "region". When the step starts, you choose the term from a short comparison, for example transcription, text box, or bubble. Code identifiers, API paths, and the database stay `region`.

**Acceptance**

- When the step starts, you choose the user-facing term from a short comparison, for example transcription, text box, or bubble. The agent does not pick one.
- Every user-facing string changes: buttons such as **Add region** and **Suggest edit**, panel headings, errors, Browse lists such as "untranslated regions", profile counts, achievement names, the moderation page, [docs/STORE.md](STORE.md), [docs/PRIVACY.md](PRIVACY.md), and the README.
- Code identifiers, API paths, and the database stay `region`. The step guide states this, and [docs/ARCHITECTURE.md](ARCHITECTURE.md) notes the mapping.
- Tests that match visible text are updated.
- This step absorbs the follow-ups "Review the term Region" and "Renaming the regions achievement".

## 43 Interface review

The popup, profile, Browse, and moderation pages are easier to scan. No new features.

**Acceptance**

- The popup's Browse button, a lone secondary button between Languages and Account, moves into a coherent navigation group or the header with **My profile** and **Moderation**. The step proposes the placement against [docs/STYLEGUIDE.md](STYLEGUIDE.md) before building it.
- On the profile page, achievements come after the bio.
- A pass over the popup, profile, Browse, and moderation pages for spacing and grouping consistency, using STYLEGUIDE tokens and no hard-coded colors. Each change is listed in the step guide with a before and after note.
- No new features.

## 44 Quality review and refactor

A deep review of the project's current state, then a refactor so the code stays maintainable. This is the last step that may wipe and recreate the D1 databases. After this step, every migration must keep existing data.

**Acceptance**

- A deep review of the client, the Worker, tests, docs, and CI. Findings go into the step guide by severity. Fixes ship as small commits, each with a regression test where it applies.
- Migrations may be squashed into one clean baseline. The staging and production D1 databases may be wiped and recreated. This is the last step that may do that, and the step guide gives the recreate commands.
- After this step, every migration preserves data. The roadmap intro and [docs/WORKFLOW.md](WORKFLOW.md) say so.
- `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm e2e`, both production builds, and `pnpm check:bundle` pass. [docs/ARCHITECTURE.md](ARCHITECTURE.md), `AGENTS.md`, and the README match the code.

## 45 CI store upload

A workflow uploads the beta packages. This step replaces the follow-up "Automated store upload from CI." It runs after step 44, so the uploaded packages use the new name and the quality review is done.

**Acceptance**

- A workflow uploads the beta zip to the Chrome Web Store API and signs the unlisted Firefox add-on with `web-ext sign`.
- It is triggered according to the step 28 decision.
- The credentials live in GitHub secrets.
- [docs/STORE.md](STORE.md) is updated.

## 46 Landing page

A public site on GitHub Pages introduces the extension and hosts the privacy policy the stores will link to. This step also covers the public store launch. Icons come from step 23. The privacy policy and store copy come from step 24, updated by step 37.

**Acceptance**

- A static `site/` (plain HTML and CSS, no new framework) deploys with a GitHub Actions Pages workflow on `*.github.io`.
- The site has the pitch, screenshots without Pixiv images, install links that point at the real store listings, and a **privacy policy** page that republishes [docs/PRIVACY.md](PRIVACY.md).
- Screenshots do not re-host Pixiv images.
- Public Chrome and Firefox packages build against the production Worker.
- The step guide covers switching the Chrome listing to public and submitting a listed Firefox add-on.

## Future

Not scheduled. Do not open a branch for these.

- User knowledge tracking. Study results become a local-or-remote picture of what the user knows.
  - Word-order results update per-word and per-phrase stats through `getKnowledge` and a write method.
  - A small spaced-repetition rule schedules the next time a phrase is a good prompt.
  - Distractor difficulty uses that level. A unit test shows an easier user gets easier distractors.
- Game sessions built from posts the user selects, leveled to their knowledge, with progression.
- Shareable tracks: a named list of posts someone else can play.
- More minigames behind the `Minigame` interface.
- Email sign-in (one-time codes). Needs a mail provider and a domain; [ADR 0009](adr/0009-mail-provider.md) keeps the comparison. Account confirmation and self-service password recovery are step 41.
- Upgrade the Cloudflare Workers plan.
- Technical debt from [ADR 0010](adr/0010-password-sign-in.md): after the Worker plan is upgraded, raise password hashing above 100,000 PBKDF2 iterations (or move to a stronger function), rehash on sign-in, and let users with old hashes recover through email.

## Follow-ups

- Building the Japanese sentence in Study (needs a Japanese tokenizer).
- Distractors drawn from other regions or from the user's level (Future: user knowledge tracking).
- IP rate limiting on the Worker.
- IP rate limiting on sign-up.
- Changing username, email, or password from the popup.
- OAuth sign-in, if a later step adds it. ADR 0004 leaves that option open and does not add the `identity` permission.
- History of changes to a region's original text, with an edit history or diff view.
- Keyboard nudging and resizing in the region editor.
- Moving a region to another page.
- Server-side duplicate detection, beyond the client `duplicate` flag.
- Show the automatic client flags (`long_text`, `no_translation`, `duplicate`) on the step 31 moderation page.
- Submission rate limiting on the Worker.
- A UI for promoting moderators.
- Restricting voting as well as submitting.
- Appeals or notifying restricted users.
- Hard-deleting or purging soft-deleted rows.
- Weighting votes by voter reputation.
- IP or ASN heuristics for vote abuse.
- Vote fuzzing.
- Moderators voiding votes.
- Restoring (undeleting) soft-deleted items.
- Reporting a region or its original text, beyond suggesting an edit.
- Reporting a user.
- A **Review translation** action next to **Request translation**, with reasons such as machine translated.
- Refreshing the session role without reopening the popup.
- Region tags (`speech`, `thought`, `narration`, `onomatopoeia`, `sound_effect`, `sign`, `other`).
  - Changing a region tag after the region is created.
  - Moderators re-tagging regions.
- A live style guide preview page.
- An in-popup theme override, instead of following `prefers-color-scheme`.
- Moderator reset of a display name.
- A reserved or offensive word list for display names.
- A stricter display-name cooldown if abuse appears.
- Theme-specific extension icons, including Firefox `theme_icons`.
- A dimmed toolbar icon while the extension is in Disabled mode.
- A badge on the toolbar icon for development builds.
- Store screenshots. The landing page may pick them up.
- A self-hosted Firefox update manifest for tester builds.
- Better Study mode for text split across several speech bubbles.
- An option to show furigana on kanji.
- Support for more than one original-text language.
- Tools for artists: an artist can request a translation, and an artist can opt their work out of the system.
- Localizing the extension's own UI.
- Notifications about translated works, such as requested artworks or new work from followed translators. Delivery and permissions get decided then.
- A license for user-submitted translations, for example CC BY-SA. That needs a privacy-policy and terms update.
- A Source code link in the popup or on the Worker, so people who use a hosted copy can get the corresponding source under AGPL section 13.
- An automated scan in CI for personal data and machine-specific paths, if the written rules prove insufficient.
- A post-deploy health check against the Worker.
- Requiring that staging deployed the same commit before a production tag deploys.
- Filtering a Pixiv listing to works that already have a translation.
- Showing translation-request counts on Pixiv listing thumbnails.
- Mastodon profile links. Instance hosts vary, so a Mastodon URL is accepted only as a custom website and is shown by its hostname.
- Reporting a user's bio or profile links.
- Follower and following lists.
- Designed achievement images to replace the letter placeholders.
- More achievements, such as vote-based or language achievements.
- Admin or owner profile tags.
- Achievements next to author names in Translation panels.
- Following from a Translation panel.

## Open items

- The GitHub remote is `origin`. `.github/workflows/ci.yml` runs after the branch is pushed. Local checks still run.
- [ADR 0004](adr/0004-backend-and-sign-in.md) is **Accepted**: Cloudflare Workers with D1, signed-out reads, and an Asia-Pacific D1 location hint. Step 09 implements that choice. The email one-time code in that record is superseded by [ADR 0009](adr/0009-mail-provider.md).
- There is no owned domain today. Step 40 decides the mail provider, the domain, and the custom API domain. Until then the landing page stays on `github.io` and the API stays on `workers.dev`. Email sign-in stays future work; [ADR 0009](adr/0009-mail-provider.md) keeps the comparison.
- The product name is Popyomi. Step 37 rebrands the project before store upload and the public launch. Step 44 is the last step that may wipe and recreate the D1 databases.
- [ADR 0013](adr/0013-deploy-environments.md) is **Accepted**: staging deploys on every push to `main` after CI, production deploys on a matching `v*` tag through a protected GitHub environment, and beta and public builds talk to the production Worker. `.github/workflows/ci.yml` implements those triggers.
