# PixivLingo

PixivLingo is a Chrome and Firefox extension that puts translations on Pixiv artwork and uses those translations to teach Japanese. The user picks one mode: **Translation** (hover a text region for the preferred language, click for other translations and ratings), **Study** (the same regions open a word-order minigame instead of revealing the translation), or **Disabled** (the extension does nothing on the page).

## Stack

WXT, TypeScript, React, and Tailwind. One codebase builds a Chrome MV3 extension and a Firefox extension. Package manager is pnpm. Tests are Vitest (unit) and Playwright (end to end). Lint and format with ESLint and Prettier.

The database and cloud provider are not chosen. Do not pick one. Steps 04–07 run on a mock `TranslationProvider`. Step 08 is an architecture decision that the user must approve before any backend code.

## Commands

None of these exist until step 01 lands the scaffold. After that:

| Command              | Purpose                                                                                      |
| -------------------- | -------------------------------------------------------------------------------------------- |
| `pnpm dev`           | Chrome dev build with reload                                                                 |
| `pnpm dev:firefox`   | Firefox dev build                                                                            |
| `pnpm build`         | Production Chrome build (`.output/chrome-mv3`)                                               |
| `pnpm build:firefox` | Production Firefox build (`.output/firefox-mv2` unless step 01 records a different WXT path) |
| `pnpm test`          | Vitest                                                                                       |
| `pnpm e2e`           | Playwright against saved fixtures, never live Pixiv                                          |
| `pnpm lint`          | ESLint                                                                                       |
| `pnpm typecheck`     | `tsc --noEmit`                                                                               |

## Layout

```
src/
  entrypoints/
    popup/          React popup: mode and preferred language
    content.ts      Content-script entry; delegates to src/content
    background.ts   Service worker; talks to TranslationProvider
  content/          Pixiv DOM only: page detector, overlay, mode UIs
  lib/
    types.ts        Translation, TextRegion, TranslationCandidate, Token
    provider/       TranslationProvider, MockProvider, later RemoteProvider
    storage.ts      WXT storage for mode, language, and local progress
    study/          Minigame interface, word-order game, tokenizer
  fixtures/         Mock posts and saved Pixiv HTML
e2e/                Playwright
docs/               Roadmap, workflow, architecture, ADRs, step guides
```

## Workflow

Follow [docs/WORKFLOW.md](docs/WORKFLOW.md). Short version: one branch per roadmap step (`step/NN-slug` from up-to-date `main`), small Conventional Commits that leave the tree green, then a validation guide in `docs/steps/`. The agent never merges. Step 00 is the only work committed directly to `main`.

Skills: `start-step`, `finish-step`, `write-adr` (shared by Cursor and Claude Code).

## Definition of done

A step is done only when all of these are true:

1. Scope in [docs/ROADMAP.md](docs/ROADMAP.md) is implemented and nothing outside that scope shipped.
2. From step 01 onward, `pnpm lint`, `pnpm typecheck`, `pnpm test`, and both production builds pass.
3. `docs/steps/NN-slug.md` tells the user how to validate Chrome and Firefox.
4. The roadmap row says **Ready for review**.
5. The user has the PR description, validates, and merges. The agent stops before merge.

## Never

- Commit to `main` (step 00 already did; it does not happen again).
- Merge, rebase onto `main`, or force-push.
- Add host permissions beyond `https://*.pixiv.net/*` and `https://i.pximg.net/*` without an ADR.
- Commit secrets, `.env` files, or Pixiv session cookies.
- Choose a database, cloud provider, or auth vendor without an explicit user decision (step 08).
- Re-host or download Pixiv images into the repo. Overlays store normalized regions only.
- Send CI or automated tests at live `pixiv.net`.
