# Step 06: Translation mode

- Branch: `step/06-translation-mode`
- Status: Done

## What changed

- The popup replaces the single preferred language with an ordered language list. Check one or more of English, Español, and Português, then move them up or down. At least one language stays selected. The default is English. See [ADR 0003](../adr/0003-language-priority-and-votes.md).
- The list is stored as `local:preferredLanguages`. If that key is missing, the old `local:preferredLanguage` value is read once as a one-item list.
- In Translation mode, hover shows the highest-scored translation in the first listed language that has one. If none of the listed languages has a translation, the tooltip says the translation is unavailable and shows the original. English is not a special fallback.
- Click opens a panel with the original, the shown translation's language, author, and score, and every other translation. Selected languages come first, in priority order. Other languages follow. Each candidate uses the same layout: a language tag, the translation, the author and score, and the vote buttons.
- Up and down votes are stored in `local:votes` and sent to the background worker. They survive a reload and do not leave the browser. Display order still follows the provider score.
- Study mode still draws regions, but hover shows no translation and click opens no panel.
- Playwright covers default English hover, ordered-language hover, the unavailable case, the click panel, vote persistence, and Study hover. Fixtures never call live Pixiv.

## Prerequisites

- Node 24 and pnpm 12. From the repo root: `pnpm install`.
- Current Chrome or Chromium, and Firefox.
- Production builds: `pnpm build` (`.output/chrome-mv3`) and `pnpm build:firefox` (`.output/firefox-mv2`).
- First Playwright run: `pnpm exec playwright install chromium`.
- A Pixiv account is not required. Public artwork pages are enough.
- If `pnpm dev` or `pnpm dev:firefox` cannot find the browser, add an untracked `web-ext.config.ts` with `binaries.chrome` and `binaries.firefox` pointing at the local executables. Do not commit that file.

## Validate in Chrome

1. `pnpm install`, then `pnpm build`.
2. Open `chrome://extensions`, enable Developer mode, and choose **Load unpacked**.
3. Select `.output/chrome-mv3`.
4. Open the popup. **Disabled** should be selected. **Languages** should show English checked, and English should be the only entry in the ordered list. The last remaining language cannot be unchecked.
5. Check **Português**, then **Español**. Move Português to the top. Reload the popup: the order should still be Português, then Español, then English if English is still checked.
6. Choose **Translation**. Leave **Debug overlay** off unless you need to see the boxes.
7. Open `https://www.pixiv.net/en/artworks/127177883`. Hover a placeholder region. With English first you should see the English placeholder text. Click the region: the panel should show the original placeholder, the shown translation details, and the other language with its tag.
8. Vote up on a candidate, reload the artwork, and open the same region. The up vote should still be pressed. Change it to down, then press down again to clear it.
9. In the popup, leave only Português selected. On a region that has no Portuguese translation, hover should say the translation is unavailable and show the original. English should not appear as a fallback.
10. Switch the popup to **Study** and reload the artwork. Hover should not show a translation, and click should not open the panel.
11. Switch to **Disabled**. The overlay should disappear.
12. Optional: `pnpm e2e`. The command rebuilds Chrome and runs the fixture checks. It does not open live Pixiv.

## Validate in Firefox

1. `pnpm build:firefox`.
2. Open `about:debugging#/runtime/this-firefox`.
3. Choose **Load Temporary Add-on** and select `.output/firefox-mv2/manifest.json`.
4. Repeat the Chrome checks: ordered languages, Translation hover and click, unavailable text, vote persistence, Study with no hover text, and Disabled removing the overlay.
5. Firefox may warn that the add-on has no extension id, and the production build logs a data-collection warning. Temporary loading should still succeed.

## Pixiv URLs

Any public pages of these shapes are enough. Ids change, so pick current ones from the home feed if a saved id is gone. Mock translations exist only for the fixture ids below; a random artwork will draw no regions until a later backend step.

- Mock single-image post used by Playwright: artwork id `111`. On live Pixiv that id may be a different work; the saved fixture is what automated tests use.
- Mock multi-page post: artwork id `333`. Region `333-r3` has only a Portuguese translation, which is the unavailable case when English is the only selected language.
- Mock post with placeholder boxes: `https://www.pixiv.net/en/artworks/127177883`. Turn on **Debug overlay** to see `127177883-r1` and `127177883-r2`.
- Same artwork without a language prefix: `https://www.pixiv.net/artworks/127177883`.
- Not an artwork: `https://www.pixiv.net/en/` and `https://www.pixiv.net/en/users/<id>`.

## Expected results

- The popup stores an ordered language list with at least one language.
- Translation hover follows that order and does not fall back to English.
- If no listed language has a translation, the tooltip says the translation is unavailable and shows the original.
- Click shows the original, the shown candidate's details, and the other translations grouped by language priority, each with a language tag.
- Votes persist across reloads and stay in the browser.
- Study hover shows nothing. Disabled draws no overlay.
- `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`, `pnpm build:firefox`, and `pnpm e2e` exit 0.

## Known limitations

- Clickable regions sit on top of the artwork, so a click inside a region does not open Pixiv's image viewer.
- Votes do not change display order. Ranking by votes is step 11.
- Study click and the word-order game are step 07.
- The popup still offers only English, Español, and Português.
- Fixture boxes for `127177883` are placeholders and will not line up with the real artwork. Automated tests use the saved `111` and `333` fixtures, not live Pixiv.
- Playwright covers Chromium only. Firefox is checked by hand.
