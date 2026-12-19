# Step 07: Study mode

- Branch: `step/07-study-mode`
- Status: Ready for review

## What changed

- In Study mode, hover still shows no translation. Clicking a region opens a word-order game. The Japanese original is shown, and the user rebuilds the translation in the first listed language that has one.
- The bank holds that translation's words plus similar distractors, shuffled. Bank tiles show words only. Tapping a bank word appends it. The answer line keeps the original punctuation on each placed target word. Tapping a placed word returns it to the bank. **Clear** empties the answer line.
- **Check** marks the sentence **Correct** or **Not quite**. Checking does not use the network. A correct check also shows the original translation with its symbols. After a wrong check the attempt stays editable, and **Show answer** reveals that same sentence.
- If none of the listed languages has a translation, or the picked text has no words, the dialog says there is nothing to practice and shows only the original.
- `Minigame`, `Tokenizer`, and `DistractorPicker` sit in `src/lib/study/` so another game can implement them later. Study results are not stored.
- Fixture `333-r1` now uses a full sentence so the game has more than two words to order.
- Playwright covers a correct order, a wrong order with **Show answer**, Escape closing the game, and Study hover still showing no tooltip. Fixtures never call live Pixiv.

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
4. Open the popup and choose **Study**. Leave **Debug overlay** off unless you need to see the boxes.
5. Open `https://www.pixiv.net/en/artworks/127177883`. Hover a placeholder region. No translation should appear.
6. Click a region. The word-order game should show the placeholder original and a shuffled bank of bare words. Place the words: the answer line should keep punctuation such as commas. Press **Check**, and confirm **Correct** or **Not quite**. A correct check should also show the original translation with its symbols. After a wrong check, **Show answer** should reveal that same sentence. Escape, **Close**, or a click outside the panel should dismiss it.
7. In the popup, leave only Português selected. On a region that has no Portuguese translation, the game should say there is nothing to practice and show the original.
8. Switch the popup to **Translation**. Hover and click should behave as in step 06. Switch to **Disabled**. The overlay should disappear.
9. Optional: `pnpm e2e`. The command rebuilds Chrome and runs the fixture checks. It does not open live Pixiv.

## Validate in Firefox

1. `pnpm build:firefox`.
2. Open `about:debugging#/runtime/this-firefox`.
3. Choose **Load Temporary Add-on** and select `.output/firefox-mv2/manifest.json`.
4. Repeat the Chrome checks: Study hover shows nothing, click opens the word-order game, Check and Show answer work, Translation is unchanged, and Disabled removes the overlay.
5. Firefox may warn that the add-on has no extension id, and the production build logs a data-collection warning. Temporary loading should still succeed.

## Pixiv URLs

Any public pages of these shapes are enough. Ids change, so pick current ones from the home feed if a saved id is gone. Mock translations exist only for the fixture ids below; a random artwork will draw no regions until a later backend step.

- Mock single-image post used by Playwright: artwork id `111`. On live Pixiv that id may be a different work; the saved fixture is what automated tests use. The English translation is the single word `Hello`.
- Mock multi-page post: artwork id `333`. Region `333-r1` is the sentence `Good morning, the weather is nice today`. Region `333-r3` has only a Portuguese translation, which is the nothing-to-practice case when English is the only selected language.
- Mock post with placeholder boxes: `https://www.pixiv.net/en/artworks/127177883`. Turn on **Debug overlay** to see `127177883-r1` and `127177883-r2`.
- Same artwork without a language prefix: `https://www.pixiv.net/artworks/127177883`.
- Not an artwork: `https://www.pixiv.net/en/` and `https://www.pixiv.net/en/users/<id>`.

## Expected results

- Study hover shows no translation and does not open the game.
- Study click opens the word-order game for the picked translation.
- The bank contains the answer words plus similar distractors, shuffled.
- Check marks the sentence right or wrong without a network request.
- Bank tiles show words only. The answer line keeps the original punctuation.
- A correct check shows the original translation with its symbols.
- A wrong check keeps the attempt editable and can reveal the answer.
- Translation mode is unchanged. Disabled draws no overlay.
- `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`, `pnpm build:firefox`, and `pnpm e2e` exit 0.

## Known limitations

- Clickable regions sit on top of the artwork, so a click inside a region does not open Pixiv's image viewer.
- The game rebuilds the translation, not the Japanese original. Japanese tokenization is a follow-up.
- Distractors come from a small common-word list. Using other regions or the user's level is step 12.
- Study results are not stored. Knowledge tracking is step 12.
- Fixture boxes for `127177883` are placeholders and will not line up with the real artwork. Automated tests use the saved `111` and `333` fixtures, not live Pixiv.
- Playwright covers Chromium only. Firefox is checked by hand.
