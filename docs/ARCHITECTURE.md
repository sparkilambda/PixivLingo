# Architecture

Living overview of PixivLingo. Update this file when a step changes the shape of the extension. The backend is intentionally undecided until step 08.

## Modes

The popup stores the mode, the preferred language, and the debug overlay flag in WXT `local` storage. See [ADR 0002](adr/0002-settings-storage.md).

| Key                       | Default    | Notes                                                                                        |
| ------------------------- | ---------- | -------------------------------------------------------------------------------------------- |
| `local:mode`              | `disabled` | One of `translation`, `study`, `disabled`. An unknown value reads as `disabled`.             |
| `local:preferredLanguage` | `en`       | BCP-47 code. The popup currently offers `en`, `es`, and `pt`. An unknown code reads as `en`. |
| `local:debugOverlay`      | `false`    | When true, the overlay outlines every region and labels it with its id.                      |

The content script matches `https://www.pixiv.net/*` and watches `local:mode` and `local:debugOverlay`. Translation and Study set `data-pixiv-lingo-mode` on `<html>`. On an artwork page they also set `data-pixiv-lingo-illust` to the artwork id and `data-pixiv-lingo-pages` to the number of collected artwork images, and they draw the overlay. Disabled removes those markers, unmounts the overlay, and does not edit anything else.

| Mode        | On a Pixiv artwork                                                                                                                                               |
| ----------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Translation | Hover a region to see the preferred language (English if that language is missing). Click for the original, other translations ordered by score, and rating.     |
| Study       | Same regions. Hover shows nothing. Click opens a minigame. The first game is word order: target tokens mixed with similar distractors, tap in order, then check. |
| Disabled    | No overlay, no DOM edits, no network.                                                                                                                            |

## Runtime

```mermaid
flowchart LR
  Popup["Popup: mode + language"] --> Storage[ExtensionStorage]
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

The content script asks the background worker for data. Only the worker talks to `TranslationProvider`, so a later remote API does not leak into the page. The content script sends `{ type: 'getRegions', illustId }`. The worker answers with `MockProvider.getRegions`. An unknown message is ignored.

## Page detection

While the mode is Translation or Study, the content script watches the current URL. An artwork is `https://www.pixiv.net/artworks/:id`, with or without a language prefix such as `/en/`. Leaving that path clears the current id. Pixiv is a SPA, so the detector re-reads `location.href` on load, `popstate`, WXT `locationchange`, and a short poll. Content scripts cannot hook `history.pushState`, and the Navigation API does not fire for `pushState` / `replaceState`.

Artwork images are the uncropped `i.pximg.net` `img-master` (`_master1200`) and `img-original` files whose illust id matches the page. Thumbnails, crops, and avatars are ignored. A mutation observer picks up later pages after "Show all". Each collected image is measured in viewport pixels, including `object-fit: contain` letterboxing, and remeasured on resize, scroll, element resize, and image load. The overlay paints normalized regions onto those boxes.

All Pixiv URL patterns live in `src/content/pixiv.ts`.

## Overlay

On an artwork, Translation and Study mount one `<pixiv-lingo-overlay>` host with an open shadow root. Pixiv CSS cannot style the overlay, and the overlay does not style Pixiv. The host covers the viewport with `pointer-events: none`, so clicks still reach the page. Each region is a box with `data-region-id`. With debug off the boxes are invisible. With debug on they get an outline and an id label, and they still let clicks through. Hover and click arrive in step 06.

A region is drawn only when the image for its `pageIndex` has been collected. On a multi-page post, later pages appear after "Show all". Pixel position is `regionToPixels`: the normalized 0..1 box mapped onto the tracked image content box. Values outside 0..1 are clamped. A zero-size image yields an empty rectangle. `layoutRegions` skips a region whose page is not on the page yet.

Leaving an artwork, switching to Disabled, or invalidating the content script removes the host. A `getRegions` response that arrives after the artwork id changed is dropped.

## TranslationProvider

Steps 04–07 ship a `MockProvider` backed by fixtures in `src/fixtures/posts.ts`. `RemoteProvider` waits for an accepted step 08 ADR.

`MockProvider` serves three posts: `111` (one page, matching the saved single-image Playwright fixture), `333` (three pages, matching the saved multi-page fixture), and `127177883` (a real two-page artwork whose region text and boxes are placeholders). An unknown illust or region returns an empty list. Candidates for a region come back in every language, ordered by score descending, with ties broken by candidate id. `submit` and `rate` resolve without storing anything. `getKnowledge` returns `{ entries: [] }`. The constructor can take a custom post list for tests. The background worker calls `getRegions` for the overlay. `getTranslations` waits for step 06.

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

`submit`, `rate`, and `getKnowledge` may be local no-ops until steps 10–12. The interface exists so those steps do not rewrite the overlay.

## Data the overlay needs

- `TextRegion`: id, illust id, page index, a box normalized to 0..1 (`x`, `y`, `width`, `height`), and `original` (the Japanese source text). Pixel position is computed when painting, so resize and zoom stay aligned. The overlay uses the box and the ids. It does not show `original` until step 06.
- `TranslationCandidate`: id, region id, BCP-47 language, text, score, author id.
- `Token`: surface text plus whether it belongs to the answer (target) or is a distractor.
- `TranslationDraft`: illust id, page index, normalized box, language, text, and an optional region id when the draft belongs to an existing region.
- `UserKnowledge`: `{ entries: [{ text, seen, correct }] }` until step 12 defines tracking.

Preferred language is chosen per candidate. If none match, use `en`. If English is also missing, show the original and say the translation is unavailable.

## What stays out of the repo

- Pixiv image bytes. The overlay positions itself over images already on the page.
- Account secrets and session cookies.
- A hosted database. Not selected yet.
