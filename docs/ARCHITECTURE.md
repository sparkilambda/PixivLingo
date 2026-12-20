# Architecture

Living overview of PixivLingo. Update this file when a step changes the shape of the extension. The backend choice is [ADR 0004](adr/0004-backend-and-sign-in.md): Cloudflare Workers with D1, email one-time codes, and an Asia-Pacific D1 location hint. Step 09 implements the read path. Until then the extension still uses `MockProvider`.

## Modes

The popup stores the mode, the ordered language list, the debug overlay flag, and local votes in WXT `local` storage. See [ADR 0002](adr/0002-settings-storage.md) and [ADR 0003](adr/0003-language-priority-and-votes.md).

| Key                        | Default    | Notes                                                                                                                                    |
| -------------------------- | ---------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `local:mode`               | `disabled` | One of `translation`, `study`, `disabled`. An unknown value reads as `disabled`.                                                         |
| `local:preferredLanguages` | `['en']`   | Ordered BCP-47 codes. The popup offers `en`, `es`, and `pt`. Unknown codes and duplicates are dropped. An empty list reads as `['en']`.  |
| `local:preferredLanguage`  | `en`       | Legacy single code from step 02. Read once as a one-item list when `local:preferredLanguages` is missing. The popup no longer writes it. |
| `local:debugOverlay`       | `false`    | When true, the overlay outlines every region and labels it with its id.                                                                  |
| `local:votes`              | `{}`       | Map of candidate id to `1` or `-1`. Votes stay on this device.                                                                           |

The content script matches `https://www.pixiv.net/*` and watches `local:mode`, `local:debugOverlay`, `local:preferredLanguages`, and `local:votes`. Translation and Study set `data-pixiv-lingo-mode` on `<html>`. On an artwork page they also set `data-pixiv-lingo-illust` to the artwork id and `data-pixiv-lingo-pages` to the number of collected artwork images, and they draw the overlay. Disabled removes those markers, unmounts the overlay, and does not edit anything else.

| Mode        | On a Pixiv artwork                                                                                                                                                                                                                                                                                         |
| ----------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Translation | Hover a region to see the highest-scored translation in the first listed language that has one. If none of the listed languages has a translation, show the original and say the translation is unavailable. Click for the original, details, other translations grouped by language priority, and rating. |
| Study       | Same regions. Hover shows nothing and fetches nothing. Click opens the word-order game: the Japanese original is shown, and the user rebuilds the picked translation from a shuffled bank of its words plus similar distractors, then checks locally.                                                      |
| Disabled    | No overlay, no DOM edits, no network.                                                                                                                                                                                                                                                                      |

## Runtime

```mermaid
flowchart LR
  Popup["Popup: mode + languages"] --> Storage[ExtensionStorage]
  Storage --> Content[ContentScript]
  Content --> Detector["PixivPageDetector (SPA nav)"]
  Detector --> Overlay["Overlay (Shadow DOM)"]
  Overlay --> TranslationUI[TranslationMode]
  Overlay --> StudyUI[StudyMode]
  Content --> Background[BackgroundWorker]
  Background --> Provider[TranslationProvider interface]
  Provider --> Mock[MockProvider fixtures]
  Provider --> Api["RemoteProvider (backend, decided at step 08)"]
```

The content script asks the background worker for data. Only the worker talks to `TranslationProvider`, so a later remote API does not leak into the page. The content script sends `{ type: 'getRegions', illustId }`, `{ type: 'getTranslations', illustId, regionId }`, and `{ type: 'rate', candidateId, value }`. The worker answers from `MockProvider`. An unknown message is ignored. In Translation, translations are fetched on the first hover or click of a region. In Study they are fetched on the first click. They are cached for the current artwork. A response that arrives after the artwork id changed is dropped.

## Page detection

While the mode is Translation or Study, the content script watches the current URL. An artwork is `https://www.pixiv.net/artworks/:id`, with or without a language prefix such as `/en/`. Leaving that path clears the current id. Pixiv is a SPA, so the detector re-reads `location.href` on load, `popstate`, WXT `locationchange`, and a short poll. Content scripts cannot hook `history.pushState`, and the Navigation API does not fire for `pushState` / `replaceState`.

Artwork images are the uncropped `i.pximg.net` `img-master` (`_master1200`) and `img-original` files whose illust id matches the page. Thumbnails, crops, and avatars are ignored. A mutation observer picks up later pages after "Show all". Each collected image is measured in viewport pixels, including `object-fit: contain` letterboxing, and remeasured on resize, scroll, element resize, and image load. The overlay paints normalized regions onto those boxes.

All Pixiv URL patterns live in `src/content/pixiv.ts`.

## Overlay

On an artwork, Translation and Study mount one `<pixiv-lingo-overlay>` host with an open shadow root. Pixiv CSS cannot style the overlay, and the overlay does not style Pixiv. The host covers the viewport with `pointer-events: none`, so clicks still reach the page. Each region is a box with `data-region-id`. With debug off the boxes are invisible. With debug on they get an outline and an id label.

In Translation and Study, regions receive the pointer. In Translation, hover shows a tooltip and click opens a details panel. In Study, hover shows nothing and click opens the word-order game. Both panels close on Escape, the close button, or a click outside the panel. A vote writes `local:votes` and sends `rate` to the worker. Display order still follows the provider score.

A region is drawn only when the image for its `pageIndex` has been collected. On a multi-page post, later pages appear after "Show all". Pixel position is `regionToPixels`: the normalized 0..1 box mapped onto the tracked image content box. Values outside 0..1 are clamped. A zero-size image yields an empty rectangle. `layoutRegions` skips a region whose page is not on the page yet.

Leaving an artwork, switching to Disabled, or invalidating the content script removes the host. A `getRegions` response that arrives after the artwork id changed is dropped.

## TranslationProvider

Steps 04–07 ship a `MockProvider` backed by fixtures in `src/fixtures/posts.ts`. [ADR 0004](adr/0004-backend-and-sign-in.md) is accepted. `RemoteProvider` is step 09 and will call a Cloudflare Worker backed by D1. Signed-out users may read. Writes need a signed-in user.

`MockProvider` serves three posts: `111` (one page, matching the saved single-image Playwright fixture), `333` (three pages, matching the saved multi-page fixture), and `127177883` (a real two-page artwork whose region text and boxes are placeholders). An unknown illust or region returns an empty list. Candidates for a region come back in every language, ordered by score descending, with ties broken by candidate id. `submit` and `rate` resolve without storing anything. `getKnowledge` returns `{ entries: [] }`. The constructor can take a custom post list for tests. The background worker calls `getRegions`, `getTranslations`, and `rate`.

```typescript
interface TranslationProvider {
  getRegions(illustId: string): Promise<TextRegion[]>;
  getTranslations(
    illustId: string,
    regionId: string,
  ): Promise<TranslationCandidate[]>;
  submit(draft: TranslationDraft): Promise<void>;
  rate(candidateId: string, value: 1 | -1): Promise<void>;
  getKnowledge(): Promise<UserKnowledge>;
}
```

`submit` and `getKnowledge` may be local no-ops until steps 10 and 12. `rate` is forwarded from the content script; `MockProvider` still stores nothing. Local votes live in `local:votes`.

## Data the overlay needs

- `TextRegion`: id, illust id, page index, a box normalized to 0..1 (`x`, `y`, `width`, `height`), and `original` (the Japanese source text). Pixel position is computed when painting, so resize and zoom stay aligned. Translation mode shows `original` when no listed language has a candidate, and in the click panel.
- `TranslationCandidate`: id, region id, BCP-47 language, text, score, author id.
- `Token`: surface text plus whether it belongs to the answer (target) or is a distractor.
- `TranslationDraft`: illust id, page index, normalized box, language, text, and an optional region id when the draft belongs to an existing region.
- `UserKnowledge`: `{ entries: [{ text, seen, correct }] }` until step 12 defines tracking.

`pickCandidate` walks the ordered language list and returns the highest-scored candidate in the first language that has one. Ties break by candidate id. If none of the listed languages match, the translation is unavailable. English is not a special fallback. `orderOthers` lists remaining candidates with the user's languages first, in priority order, then every other language. Inside each language, score is descending and ties break by id.

## Study

Study uses the same `pickCandidate` result as Translation hover. The user sees the Japanese `original` and rebuilds that translation. Checking is local and does not use the network. Study results are not stored; that is step 12.

The game sits behind interfaces in `src/lib/study/`:

- `Tokenizer` splits a sentence into words. `wordTokenizer` drops punctuation and keeps words such as `don't` and `well-known` whole. Japanese is not tokenized in this step.
- `DistractorPicker` chooses extra words. `wordListDistractors` draws from a small common-word list for `en`, `es`, and `pt`. A distractor is similar when it is the same language, is not a copy of an answer word (case-insensitive), is unique, and has a length close to the nearest answer word. Ties follow the injected random source. An unknown language yields no distractors.
- `Minigame` creates a puzzle and checks an attempt. `wordOrderGame` builds a bank of target tokens plus `clamp(answerLength, 2, 4)` distractors, shuffled. The attempt is the list of bank indexes the user placed. The sentence is right only when those surfaces match the answer words in order. An empty or punctuation-only translation yields no puzzle.

Bank tiles show words only. The answer line attaches the original punctuation to each placed target word. A correct check, and **Show answer**, display the original translation with its symbols.

If no listed language has a translation, or the picked text has no words, the dialog says there is nothing to practice and shows only the original.

## What stays out of the repo

- Pixiv image bytes. The overlay positions itself over images already on the page.
- Account secrets and session cookies.
- A hosted database. Chosen in [ADR 0004](adr/0004-backend-and-sign-in.md): Cloudflare D1, primary location hint Asia-Pacific. No database is provisioned in this repo yet.
