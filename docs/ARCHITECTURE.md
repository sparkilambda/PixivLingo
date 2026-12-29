# Architecture

Living overview of PixivLingo. Update this file when a step changes the shape of the extension. The backend choice is [ADR 0004](adr/0004-backend-and-sign-in.md): Cloudflare Workers with D1 and an Asia-Pacific D1 location hint. Sign-in is a username and password, per [ADR 0009](adr/0009-mail-provider.md) and [ADR 0010](adr/0010-password-sign-in.md). Email is required, unique, and not verified. No mail is sent. The step 09 API and sessions are [ADR 0005](adr/0005-remote-api-and-sessions.md); its auth routes are superseded by ADR 0010, and its mock/remote setting is superseded by [ADR 0011](adr/0011-remote-only-builds.md). Submissions and moderation flags are [ADR 0006](adr/0006-submissions-and-moderation-flags.md). Votes and ranking are [ADR 0007](adr/0007-votes-and-ranking.md).

## Modes

The popup stores the mode, the ordered language list, mock votes, the signed-in session, and mock submissions in WXT `local` storage. The data source is a compile-time build flag, not a stored setting. Language codes come from the shared catalogue in `src/lib/languages.ts`. Popup and overlay styling follow [STYLEGUIDE.md](STYLEGUIDE.md). See [ADR 0002](adr/0002-settings-storage.md), [ADR 0003](adr/0003-language-priority-and-votes.md), [ADR 0005](adr/0005-remote-api-and-sessions.md), [ADR 0006](adr/0006-submissions-and-moderation-flags.md), [ADR 0007](adr/0007-votes-and-ranking.md), [ADR 0010](adr/0010-password-sign-in.md), [ADR 0011](adr/0011-remote-only-builds.md), and [ADR 0012](adr/0012-test-distribution.md).

| Key                            | Default          | Notes                                                                                                                                                                                     |
| ------------------------------ | ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `local:mode`                   | `translation`    | One of `translation`, `study`, `disabled`. An unknown value reads as `translation`.                                                                                                       |
| `local:preferredLanguages`     | `['en']`         | Ordered catalogue codes. The popup can search, add, reorder, and remove languages from `src/lib/languages.ts`. Unknown codes and duplicates are dropped. An empty list reads as `['en']`. |
| `local:preferredLanguage`      | `en`             | Legacy single code from step 02. Copied once into `local:preferredLanguages` when that list is missing, then removed.                                                                     |
| `local:votes`                  | `{}`             | Map of candidate id to `1` or `-1`. Mock votes stay on this device. Remote votes live in D1.                                                                                              |
| `local:session`                | `null`           | `{ token, userId, username, email, expiresAt, role }` after sign-in. A value without a username, and any other malformed value, reads as signed out.                                      |
| `session:accountDraft`         | `null`           | Sign-in or create-account fields, including which form was open. Kept until sign-up, sign-in, sign-out, or the browser closes. An empty or malformed value reads as none.                 |
| `session:authSessionCheckedAt` | `null`           | Milliseconds when the Worker last confirmed the stored session. A popup open within 30 seconds reuses that check. An empty or malformed value reads as none.                              |
| `local:mockSubmissions`        | empty lists      | `{ regions, candidates }` submitted in a mock build. Malformed entries are dropped. Mock reads merge these with fixtures.                                                                 |
| `local:mockDisplayName`        | `null`           | Mock display name for the local user `you`. A blank or malformed value reads as none, so the panel shows `you`.                                                                           |
| `local:mockRequests`           | `{}`             | Map of artwork id to the local mock user's requested language. Unknown codes are dropped.                                                                                                 |
| `local:mockProfile`            | private defaults | Mock bio, links, visibility, and hide-activity for the local user `you`. A malformed value reads as the defaults.                                                                         |

The content script matches `https://www.pixiv.net/*` and watches `local:mode`, `local:preferredLanguages`, and `local:session`. Translation and Study set `data-pixiv-lingo-mode` on `<html>`. On an artwork page they also set `data-pixiv-lingo-illust` to the artwork id and `data-pixiv-lingo-pages` to the number of collected artwork images, and they draw the overlay. On listing pages, and on related-work cards, they mark thumbnails that have a translation in one of the user's languages. Disabled removes those markers, unmounts the overlay, removes the listing tags, and does not edit anything else.

| Mode        | On a Pixiv artwork                                                                                                                                                                                                                                                                                                                                                                                                                            |
| ----------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Translation | Hover a region to see the highest-scored translation in the first listed language that has one. If none of the listed languages has a translation, show the original and say the translation is unavailable. Click for the original, details, other translations grouped by language priority, and rating. **Add region** draws a new box. The click panel can add a translation to that region. Listing thumbnails show language-code pills. |
| Study       | Same regions. Hover shows nothing and fetches nothing. Click opens the word-order game: the Japanese original is shown, and the user rebuilds the picked translation from a shuffled bank of its words plus similar distractors, then checks locally. **Add region** and **Add translation** work here too. Adding a translation does not list the other candidates. Listing thumbnails show the same language-code pills.                    |
| Disabled    | No overlay, no DOM edits, no network.                                                                                                                                                                                                                                                                                                                                                                                                         |

## Runtime

```mermaid
flowchart LR
  Popup["Popup: mode, languages, account"] --> Storage[ExtensionStorage]
  Popup --> Background
  Popup --> ProfilePage[Profile page]
  ProfilePage --> Background
  Storage --> Content[ContentScript]
  Content --> Detector["PixivPageDetector (SPA nav)"]
  Detector --> Overlay["Overlay (Shadow DOM)"]
  Overlay --> TranslationUI[TranslationMode]
  Overlay --> StudyUI[StudyMode]
  Content --> Background[BackgroundWorker]
  Background --> Provider[TranslationProvider interface]
  Provider --> Mock[MockProvider fixtures]
  Provider --> Remote[RemoteProvider]
  Remote --> Worker["Cloudflare Worker + D1"]
```

`src/content/index.ts` only starts the controller. The controller holds page state. Detector, tracker, and overlay for one artwork live in `page-session.ts`. Listing thumbnails are scanned in `content/listing/`. Async loads, votes, submits, and moderation live in `content/actions/`. Overlay props come from the pure `toOverlayProps` helper.

The content script asks the background worker for data. Only the worker talks to `TranslationProvider` and to the API, so a remote call does not leak into the page. The content script sends `{ type: 'getRegions', illustId, languages }`, `{ type: 'getTranslations', illustId, regionId }`, `{ type: 'getTranslatedIllusts', illustIds }`, `{ type: 'rate', candidateId, value }`, `{ type: 'submit', draft }`, and `{ type: 'openProfile', userId }`. The popup sends `authSignIn`, `authSignUp`, `authSignOut`, and `authGetSession`. The unlisted `profile.html` page sends `getProfile`, `setDisplayName`, `updateProfile`, `listProfileWorks`, and, for a moderator, `restrictUser` and `clearProfile`. The unlisted `moderation.html` page sends `listReports`, `resolveReport`, and `listModerationLog`. Those messages, and the auth messages, are accepted only when `sender.url` is under the extension origin. The worker answers region and translation requests from `MockProvider` or `RemoteProvider`. A submit or a vote answers `{ ok: true, value }` or `{ ok: false, error }`. An unknown message is ignored. `getRegions` includes the user's languages. Each region then carries `previews`: the top translation in each of those languages. In Translation, hover shows that preview and does not fetch the full candidate list. If a region has no `previews`, hover still fetches translations. Click loads the full list. In Study, translations are fetched on the first click. They are cached for the current artwork. Changing the language list reloads regions so the previews match. A response that arrives after the artwork id changed is dropped. After a successful submit, the content script refetches regions and the affected region's translations.

When a moderator opens a report row, `moderation.html` asks Pixiv for that artwork's page list and loads the matching master image so the region boxes can be drawn on the page. Those requests omit cookies. A static `declarativeNetRequest` rule sets `Referer: https://www.pixiv.net/` on `i.pximg.net` image requests. If the page list or the image fails, the row keeps the empty box diagram and the artwork link. See [ADR 0014](adr/0014-moderation-image-preview.md).

Production builds and ordinary `pnpm dev` require `WXT_API_BASE_URL`. The manifest requests `storage`, `declarativeNetRequest`, host access to `https://www.pixiv.net/*` and `https://i.pximg.net/*`, and a host permission for the API host. The match pattern omits the port, because Firefox ignores a pattern that includes one. A localhost URL also grants `127.0.0.1`, and the reverse. A mock build (`WXT_USE_MOCK=true`) may omit the API URL; it still requests the Pixiv hosts and `declarativeNetRequest`. The Worker answers CORS preflight for those extension requests.

`WXT_RELEASE_CHANNEL=beta` builds a tester package: the name is `PixivLingo BETA`, the description includes `THIS EXTENSION IS FOR BETA TESTING`, and output goes to `.output/chrome-mv3-beta` or `.output/firefox-mv2-beta`. Tester builds still require `WXT_API_BASE_URL` and talk to the production Worker. The Firefox manifest sets a gecko add-on id (`pixiv-lingo@sparkilambda` for release, `pixiv-lingo-beta@sparkilambda` for beta), `strict_min_version` 140.0, and the data-collection categories the Worker receives. See [ADR 0012](adr/0012-test-distribution.md) and [ADR 0013](adr/0013-deploy-environments.md).

## Page detection

While the mode is Translation or Study, the content script watches the current URL. An artwork is `https://www.pixiv.net/artworks/:id`, with or without a language prefix such as `/en/`. Leaving that path clears the current id. Pixiv is a SPA, so the detector re-reads `location.href` on load, `popstate`, WXT `locationchange`, and a short poll. Content scripts cannot hook `history.pushState`, and the Navigation API does not fire for `pushState` / `replaceState`.

Artwork images are the uncropped `i.pximg.net` `img-master` (`_master1200`) and `img-original` files whose illust id matches the page. Login-only works add a 32-character token after the id in the filename; the detector still reads the numeric id. Thumbnails, crops, and avatars are ignored. A mutation observer picks up later pages after "Show all". Each collected image is measured in viewport pixels, including `object-fit: contain` letterboxing, and remeasured on resize, scroll, element resize, and image load. The overlay paints normalized regions onto those boxes.

All Pixiv URL patterns live in `src/content/pixiv.ts`.

On any Pixiv page in Translation or Study, the listing scanner finds artwork links that wrap an `i.pximg.net` thumbnail. Title-only links and the artwork currently open are skipped. Ids found within about 150 ms are batched, at most 60 per request. The content script caches each result, including "no translations", for five minutes. A thumbnail is tagged only when at least one of the user's languages has a non-deleted translation. Each matching language is its own pill at the bottom left of the thumbnail, in the user's priority order. Changing the language list re-renders from the cache. Disabled mode removes every tag and sends no listing request.

## Overlay

On an artwork, Translation and Study mount one `<pixiv-lingo-overlay>` host with an open shadow root. Pixiv CSS cannot style the overlay, and the overlay does not style Pixiv. The host covers the viewport with `pointer-events: none`, so clicks still reach the page. Each region is a box with `data-region-id`. In Translation and Study every region draws a visible outline that gets stronger on hover or keyboard focus. Region ids are not shown. Disabled mode draws nothing.

**Request translation** mounts a second open shadow host, `<pixiv-lingo-request>`, in Pixiv's Like bar visually left of Like. The bar uses `row-reverse`, so that visual place is after Like in the DOM. The button uses the bar's text color, including after Like turns blue. After a bookmark, Pixiv swaps the heart button for a link; that link still counts as part of the action group so Like stays the insertion point. The button then scrolls and sticks with that bar. The host stays mounted while that Like node is still in the bar, including after the sticky bar sits far below the scrolled image. The language form stays in the overlay and opens above the in-bar button. If Pixiv rebuilds the bar, the request host is inserted again.

In Translation and Study, regions receive the pointer and are keyboard reachable. In Translation, hover or focus shows a tooltip and click or Enter opens a details panel. In Study, hover shows nothing and click opens the word-order game. Both panels close on Escape, the close button, or a click outside the panel. The tooltip and every panel sit below the region when they fit, otherwise above, and align to the region's left edge when they fit, otherwise to the right edge. A moderator can edit a region's original text from the Translation panel. A vote sends `rate` to the background worker. The panel updates the pressed button and the `+up −down` counts immediately, and keeps the current order until the panel closes. Closing the panel refetches that region's translations so hover and the next open use the new Wilson scores.

**Add region** arms draw mode. The overlay outlines existing regions, shows a crosshair, and captures a drag on one artwork image. Escape or **Cancel** leaves draw mode. A rectangle smaller than 8 px on a side is ignored. The drawn box is clamped to that image and stored as 0..1 coordinates. The new-region form requires the original Japanese text and does not ask for a translation. Original and translation fields accept line breaks. The overlay keeps those breaks when it shows the text. The form is placed from the drawn 0..1 box on the tracked image, so it follows scroll and resize. Arrow keys and other typing keys stay in the form and do not trigger Pixiv artwork or page shortcuts. Escape still closes the form. After the region exists, **Add translation** on that region asks only for language and text. The language picker lists the user's preferred languages first, then the rest of the catalogue, and defaults to the first preferred language. The Worker accepts only catalogue codes. The client computes `long_text`, `no_translation`, and `duplicate` flags before submit. Remote submit needs a signed-in session. Mock submit does not.

A region is drawn only when the image for its `pageIndex` has been collected. On a multi-page post, later pages appear after "Show all". Pixel position is `regionToPixels`: the normalized 0..1 box mapped onto the tracked image content box. Values outside 0..1 are clamped. A zero-size image yields an empty rectangle. `layoutRegions` skips a region whose page is not on the page yet.

Leaving an artwork, switching to Disabled, or invalidating the content script removes the host. A `getRegions` response that arrives after the artwork id changed is dropped.

## TranslationProvider

`MockProvider` is backed by fixtures in `src/fixtures/posts.ts`. `RemoteProvider` calls the Worker API in `worker/`. Signed-out users may read. Remote writes need a signed-in user.

`MockProvider` serves three posts: `111` (one page, matching the saved single-image Playwright fixture), `333` (three pages, matching the saved multi-page fixture), and `127177883` (a real two-page artwork whose region text and boxes are placeholders). An unknown illust or region returns an empty list unless a mock submission created it. Candidates for a region come back in every language, ordered by Wilson score descending, then fewer downvotes, then candidate id. `getRegions` with a non-empty language list attaches `previews` from that same ranked list: at most one candidate per requested language. An empty language list leaves `previews` off. `submit` stores the region and optional candidate in `local:mockSubmissions` with author `you` and zero votes. A candidate for an unknown region returns `{ ok: false, error: 'not_found' }`. `rate` writes `local:votes`, rejects a vote on author `you`, and always reports `{ counted: true }`. `getProfile('you')` builds a profile from those mock submissions and `local:mockProfile`. Any other id returns `private`. Mock profiles include achievements derived from mock submissions, empty tags, follower and following counts of 0, and `viewerFollows: null`. `updateProfile` stores a validated bio, links, and privacy settings in `local:mockProfile`. `listProfileWorks('you')` lists artworks from mock submissions. Mock `clearProfile` and `setFollow` return `unsupported`. Mock Browse ignores the `following` filter. `setDisplayName` stores a validated name in `local:mockDisplayName`, with no uniqueness check and no rate limit. Fixture candidates use `authorName` equal to `authorId`. Later reads of `you` candidates use the stored display name, or `you` when none is set. `getKnowledge` returns `{ entries: [] }`. The constructor can take a custom post list, a submission store, a vote store, and a display-name store for tests.

`RemoteProvider.getRegions` and `getTranslations` `fetch` the Worker, encode ids, and return `{ ok: false, error: 'unavailable' }` for a non-2xx or malformed body. `getRegions` appends `?languages=` when the language list is non-empty, and accepts an optional `previews` array on each region. A stored session token is sent as `Authorization: Bearer` when present. `GET /v1/illusts/:id/regions` without `languages` still returns regions with no `previews` field. `submit` POSTs to the Worker write routes and maps 401, 400, 403, and 404 to `unauthorized`, `invalid`, `forbidden` or `restricted`, and `not_found`. A missing token is `unauthorized`. `rate` PUTs or DELETEs `/v1/candidates/:candidateId/vote` and maps 401, 403, 404, and 429 to `unauthorized`, `own_candidate`, `not_found`, and `rate_limited`. `getProfile` GETs `/v1/users/:id/profile`, sending the session token only when one is present, and maps 403 `profile_private`, 403, and 404 to `private`, `forbidden`, and `not_found`. The profile includes stored achievements with unlock history, profile tags, follower and following counts, and `viewerFollows`. `updateProfile` PATCHes `/v1/users/:id/profile`. `listProfileWorks` GETs `/v1/users/:id/works`. `clearProfile` DELETEs `/v1/users/:id/about`. `setFollow` PUTs or DELETEs `/v1/users/:id/follow`. Browse translated and recent lists send `following=1` when that filter is on. `setDisplayName` PUTs `/v1/users/:id/display-name` and maps 401, 400, 403, 409, and 429 to `unauthorized`, `invalid`, `forbidden` or `restricted`, `taken`, and `rate_limited`. `getKnowledge` returns empty. Reads and writes return a `Result`.

The background worker picks the provider from the compile-time `WXT_USE_MOCK` flag. Production builds always use `RemoteProvider`. Unit tests, Playwright, and the mock scripts set the flag so they keep using `MockProvider`. A production or beta bundle must not contain the fixture marker; `pnpm check:bundle` verifies that. If a beta output folder exists, the check also fails when that folder contains the marker.

```typescript
interface TranslationProvider {
  getRegions(
    illustId: string,
    languages: readonly LanguageCode[],
  ): Promise<Result<TextRegion[], 'unavailable'>>;
  getTranslations(
    illustId: string,
    regionId: string,
  ): Promise<Result<TranslationCandidate[], 'unavailable'>>;
  submit(draft: TranslationDraft): Promise<SubmitResponse>;
  rate(
    candidateId: string,
    value: 1 | -1 | null,
  ): Promise<Result<RateResult, RateErrorCode>>;
  getProfile(userId: string): Promise<Result<UserProfile, ProfileErrorCode>>;
  setDisplayName(
    name: string | null,
  ): Promise<Result<DisplayNameResult, DisplayNameErrorCode>>;
  getRequests(
    illustId: string,
  ): Promise<Result<TranslationRequests, 'unavailable'>>;
  setRequest(
    illustId: string,
    language: LanguageCode | null,
  ): Promise<Result<TranslationRequests, RequestErrorCode>>;
  getTranslatedIllusts(
    illustIds: readonly string[],
  ): Promise<Result<TranslatedIllust[], 'unavailable'>>;
  getKnowledge(): Promise<UserKnowledge>;
}
```

`getKnowledge` may be a local no-op until step 13. `rate` is forwarded from the content script. `null` clears the vote. The result says whether the vote counts.

## Backend

The Worker in `worker/` serves:

- `GET /v1/illusts/translated?ids=`
- `GET /v1/illusts/:illustId/regions`
- `GET /v1/illusts/:illustId/request`
- `PUT /v1/illusts/:illustId/request`
- `DELETE /v1/illusts/:illustId/request`
- `GET /v1/illusts/:illustId/regions/:regionId/translations`
- `POST /v1/illusts/:illustId/regions`
- `POST /v1/illusts/:illustId/regions/:regionId/translations`
- `PUT /v1/candidates/:candidateId/vote`
- `DELETE /v1/candidates/:candidateId/vote`
- `PATCH /v1/regions/:regionId`
- `GET /v1/users/:id/profile`
- `PATCH /v1/users/:id/profile`
- `GET /v1/users/:id/works`
- `DELETE /v1/users/:id/about`
- `PUT /v1/users/:id/display-name`
- `PUT /v1/users/:id/restriction`
- `DELETE /v1/users/:id/restriction`
- `PUT /v1/users/:id/follow`
- `DELETE /v1/users/:id/follow`
- `GET /v1/browse/translated`
- `GET /v1/browse/recent`
- `POST /v1/auth/sign-up`
- `POST /v1/auth/sign-in`
- `GET /v1/auth/session`
- `POST /v1/auth/sign-out`

`GET /v1/illusts/translated?ids=` takes up to 60 numeric artwork ids, drops duplicates, and returns `{ illusts: [{ illustId, languages }] }` for the ids that have a non-deleted translation. Untranslated ids are omitted. An empty list, a non-numeric id, or more than 60 ids returns `400 invalid`. The response is cached for 60 seconds. `GET /v1/illusts/:illustId/regions?languages=` keeps only catalogue codes, drops duplicates, and attaches `previews` on each region: at most one `{ id, language, text }` per requested language, the top-ranked non-deleted candidate. Without `languages`, the response has no `previews` field. The POST region and translation routes, the vote routes, the request write routes, the profile update route, the display-name route, and the region-edit route require a signed-in user. `GET /v1/users/:id/profile` and `GET /v1/users/:id/works` are optional-auth. `GET /v1/illusts/:id/request` is public and returns per-language counts plus the caller's request language when a session is present. A moderator can always edit a region's original text and box. The author can edit them only while the region has no non-deleted translation. Profiles default to private. The owner and moderators always see the full profile. Anyone else gets `403 profile_private` for a private profile. A public profile with activity hidden omits activity and works. Profile tags come from `users.role`. Achievements are stored in `achievement_unlocks`. Creating a region or a translation writes any newly reached levels in the same D1 batch as the insert. Each unlock is permanent: deleting content later does not remove it. The profile returns each unlocked achievement with its current level and history. History includes the artwork id only when the viewer may see activity. `PUT` and `DELETE /v1/users/:id/follow` require a signed-in user, are idempotent, and return `{ following, followers }` for the target. Following yourself is `400 invalid`. A private target the caller cannot see is `403 profile_private`. A restricted user cannot follow. Each user can follow at most 1,000 people. `GET /v1/browse/translated` and `GET /v1/browse/recent` accept `following=1`, which requires a signed-in user and keeps translations by followed authors. For a normal user those authors must have a public profile with activity shown. A moderator sees every followed author. Only that user can change their display name, bio, links, and privacy settings. A restricted user can still change privacy settings. A timed-out or banned user cannot change it. A name is 2 to 24 characters after NFKC normalization, unique case-insensitively, and cannot match another user's username. Sign-up rejects a username that matches an existing display name. At most 5 changes are allowed per rolling hour. Translation reads return `authorName`: the author's display name, otherwise the username, otherwise the raw `authorId` for seeded rows with no user. A new region needs `pageIndex`, a box inside 0..1, and `original`. A translation is submitted on the region translations route after the region exists. The translation create response is `{ regionId, candidateId }`. Translations for a region that is not on that illust return 404. The Worker computes `no_translation` and `long_text`, using the 300-character limit, and merges them with the known flags the client sent. Unknown flags are dropped. GET routes do not return flags. Translation reads compute `upvotes`, `downvotes`, and the Wilson `score` from eligible votes. A signed-in read also returns `myVote`. `GET /v1/auth/session` returns the user and the session `expiresAt`, including a slide forward when fewer than 15 days remain. An hourly cron deletes expired sessions, stale `sign_in_failures` rows, `display_name_changes` rows older than one hour, `profile_changes` rows older than one hour, and `request_writes` rows older than one hour.

D1 stores `users`, `sign_in_failures`, `sessions`, `regions`, `candidates`, `votes`, `vote_writes`, `display_name_changes`, `user_links`, `profile_changes`, `translation_requests`, `request_writes`, `follows`, and `achievement_unlocks`. A password is PBKDF2-SHA256 with a per-user salt, and the iteration count is stored in the hash. Session tokens are stored as SHA-256 hashes. Sign-up takes a username, an email, and a password and returns a session. Sign-in takes a username and a password. Five failed sign-ins lock that username for 15 minutes. No mail is sent. A forgotten password is reset by an operator with `pnpm api:hash-password` and `wrangler d1 execute`. Both columns are required. The migration deletes every account that existed before this step. See [ADR 0010](adr/0010-password-sign-in.md). `pnpm api:migrate:local` and `pnpm api:seed:local` prepare local D1 from the same fixtures `MockProvider` uses. Staging and production D1 ids live in `worker/wrangler.toml` after those databases are created with the `apac` location hint. Those ids are resource identifiers and they are committed with the rest of the Wrangler config. CI applies D1 migrations and then deploys the staging Worker on every push to `main`, and the production Worker on a matching `v*` tag. Pull requests run a dry-run that does not deploy.

## Data the overlay needs

- `TextRegion`: id, illust id, page index, a box normalized to 0..1 (`x`, `y`, `width`, `height`), and `original` (the Japanese source text). Pixel position is computed when painting, so resize and zoom stay aligned. Translation mode shows `original` when no listed language has a candidate, and in the click panel. Optional `previews` holds the hover text for each requested language.
- `TranslationCandidate`: id, region id, BCP-47 language, text, upvotes, downvotes, Wilson score, author id, public `authorName`, and optional `myVote`.
- `Token`: surface text plus whether it belongs to the answer (target) or is a distractor.
- `TranslationDraft`: either a new region (`kind: 'region'`, illust id, page index, normalized box, original text, flags) or a translation for an existing region (`kind: 'translation'`, illust id, region id, language, text, flags).
- `SubmitResult`: `regionId` and an optional `candidateId`.
- `UserKnowledge`: `{ entries: [{ text, seen, correct }] }` until step 13 defines tracking.

`pickCandidate` walks the ordered language list and returns the highest-scored candidate in the first language that has one. Score is the Wilson lower bound of eligible upvotes over upvotes plus downvotes. Ties break by fewer downvotes, then candidate id. If none of the listed languages match, the translation is unavailable. English is not a special fallback. `orderOthers` lists remaining candidates with the user's languages first, in priority order, then every other language. Inside each language, the same ranking applies.

## Study

Study uses the same `pickCandidate` result as Translation hover. The user sees the Japanese `original` and rebuilds that translation. Checking is local and does not use the network. Study results are not stored; that is step 13.

The game sits behind interfaces in `src/lib/study/`:

- `Tokenizer` splits a sentence into words. `wordTokenizer` drops punctuation and keeps words such as `don't` and `well-known` whole. Japanese is not tokenized in this step.
- `DistractorPicker` chooses extra words. `wordListDistractors` draws from a small common-word list for `en`, `es`, and `pt`. A distractor is similar when it is the same language, is not a copy of an answer word (case-insensitive), is unique, and has a length close to the nearest answer word. Ties follow the injected random source. An unknown language yields no distractors.
- `Minigame` creates a puzzle and checks an attempt. `wordOrderGame` builds a bank of target tokens plus `clamp(answerLength, 2, 4)` distractors, shuffled. The attempt is the list of bank indexes the user placed. The sentence is right only when those surfaces match the answer words in order. An empty or punctuation-only translation yields no puzzle.

Bank tiles show words only. The answer line attaches the original punctuation to each placed target word. A correct check, and **Show answer**, display the original translation with its symbols and line breaks.

If no listed language has a translation, or the picked text has no words, the dialog says there is nothing to practice and shows only the original.

## What stays out of the repo

- Pixiv image bytes. The overlay positions itself over images already on the page.
- Account secrets, session tokens, and `.env` files. Passwords are hashed before they are stored.
