# Roadmap

One branch per step (`step/NN-slug`), cut from `main`. Status words are defined in [WORKFLOW.md](WORKFLOW.md). Do not start a step until every earlier step is **Done** and merged to `main`.

The agent writes the validation guide, marks the row **Ready for review**, and stops. You review and may ask for changes while the row stays **Ready for review**. When you ask for the pull request, the agent sets the row to **Done**, then opens the pull request. A further review happens on GitHub, and any changes there are committed while the row stays **Done**. You merge the pull request on GitHub.

| Step                                                                | Branch                        | Status           |
| ------------------------------------------------------------------- | ----------------------------- | ---------------- |
| [00 Bootstrap](#00-bootstrap)                                       | committed on `main`           | Done             |
| [01 Extension scaffold](#01-extension-scaffold)                     | `step/01-extension-scaffold`  | Done             |
| [02 Settings and modes](#02-settings-and-modes)                     | `step/02-settings-modes`      | Done             |
| [03 Pixiv page detection](#03-pixiv-page-detection)                 | `step/03-page-detection`      | Done             |
| [04 Data model and mock provider](#04-data-model-and-mock-provider) | `step/04-mock-provider`       | Done             |
| [05 Overlay rendering](#05-overlay-rendering)                       | `step/05-overlay`             | Done             |
| [06 Translation mode](#06-translation-mode)                         | `step/06-translation-mode`    | Done             |
| [07 Study mode](#07-study-mode)                                     | `step/07-study-mode`          | Done             |
| [08 Backend decision](#08-backend-decision)                         | `step/08-backend-decision`    | Done             |
| [09 Backend and RemoteProvider](#09-backend-and-remoteprovider)     | `step/09-remote-provider`     | Done             |
| [10 Submit translations](#10-submit-translations)                   | `step/10-submit-translations` | Done             |
| [11 Ratings and ranking](#11-ratings-and-ranking)                   | `step/11-ratings`             | Done             |
| [12 Moderation](#12-moderation)                                     | `step/12-moderation`          | Ready for review |
| [13 User knowledge tracking](#13-user-knowledge-tracking)           | `step/13-knowledge`           | Planned          |
| [14 Release prep](#14-release-prep)                                 | `step/14-release`             | Planned          |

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
- The Translation click panel shows **Delete** on candidates and on the region when allowed. For moderators it also shows **Time out** and **Ban** next to each candidate's author. The Study panel shows only the author's own **Delete** actions, and it never reveals other translations.
- `TranslationProvider` gains `deleteRegion`, `deleteCandidate`, and `restrictUser`. Mock can delete items in `local:mockSubmissions`, which it treats as the local user's own. Moderator actions are remote only.
- Worker tests cover: an author deleting their own candidate, an author blocked from deleting a region that has a candidate, a non-moderator blocked from moderator routes, a timed-out user rejected on submit and accepted once the timeout ends, and deleted rows missing from reads.
- Disabled mode still does nothing.

## 13 User knowledge tracking

Study results become a local-or-remote picture of what the user knows.

**Acceptance**

- Word-order results update per-word and per-phrase stats through `getKnowledge` and a write method added in this step.
- A small spaced-repetition rule schedules the next time a phrase is a good prompt. Document the rule in the step guide.
- Distractor difficulty uses that level. A unit test shows an easier user gets easier distractors.

## 14 Release prep

Store packaging. No new product behavior.

**Acceptance**

- Icons, a short store description, and a privacy policy that matches what the extension actually stores and sends.
- Chrome and Firefox packages build with a version number.
- The step guide lists the store fields you still have to paste in by hand.

## Future

Not scheduled. Do not open a branch for these.

- Game sessions built from posts the user selects, leveled to their knowledge, with progression.
- Shareable tracks: a named list of posts someone else can play.
- More minigames behind the `Minigame` interface.

## Follow-ups

- Building the Japanese sentence in Study (needs a Japanese tokenizer).
- Distractors drawn from other regions or from the user's level (step 13).
- A custom API domain, and the transactional mail provider for email sign-in codes.
- IP rate limiting on the Worker, beyond the per-email code throttle.
- Making Remote the default data source at release, once a production API URL is part of the store build.
- OAuth sign-in, if a later step adds it. ADR 0004 leaves that option open and does not add the `identity` permission.
- Editing a user's own submissions.
- Server-side duplicate detection, beyond the client `duplicate` flag.
- A moderation queue or review UI for flagged submissions.
- Submission rate limiting on the Worker.
- Resizing or moving a drawn box after it is submitted.
- A UI for promoting moderators.
- Restricting voting as well as submitting.
- Appeals or notifying restricted users.
- Hard-deleting or purging soft-deleted rows.
- Weighting votes by voter reputation.
- IP or ASN heuristics for vote abuse.
- Vote fuzzing.
- Moderators voiding votes.
- Restoring (undeleting) soft-deleted items.
- A viewer for the `moderation_actions` log.
- Refreshing the session role without reopening the popup.

## Open items

- The GitHub remote is `origin`. `.github/workflows/ci.yml` runs after the branch is pushed. Local checks still run.
- [ADR 0004](adr/0004-backend-and-sign-in.md) is **Accepted**: Cloudflare Workers with D1, email one-time codes, signed-out reads, and an Asia-Pacific D1 location hint. Step 09 implements that choice.
