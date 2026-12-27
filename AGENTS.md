# PixivLingo

PixivLingo is a Chrome and Firefox extension that puts translations on Pixiv artwork and uses those translations for learning Japanese. The user picks one mode: **Translation** (hover a text region for the preferred language, click for other translations and ratings), **Study** (the same regions open a word-order minigame instead of revealing the translation), or **Disabled** (the extension does nothing on the page).

## Stack

WXT, TypeScript, React, and Tailwind. One codebase builds a Chrome MV3 extension and a Firefox extension. Package manager is pnpm. Tests are Vitest (unit) and Playwright (end to end). Lint and format with ESLint and Prettier.

The backend is Cloudflare Workers with D1, chosen in step 08. The Worker lives in `worker/`. Production builds always use `RemoteProvider` and require `WXT_API_BASE_URL`. Mock stays available for unit tests, e2e, and local review through `WXT_USE_MOCK=true`. Do not choose a different database, cloud, or auth vendor.

## Commands

These commands are available after `pnpm install`:

| Command                   | Purpose                                                                |
| ------------------------- | ---------------------------------------------------------------------- |
| `pnpm dev`                | Chrome dev build with reload                                           |
| `pnpm dev:firefox`        | Firefox dev build                                                      |
| `pnpm dev:mock`           | Chrome dev build with fixtures                                         |
| `pnpm dev:mock:firefox`   | Firefox dev build with fixtures                                        |
| `pnpm build`              | Production Chrome build (`.output/chrome-mv3`)                         |
| `pnpm build:firefox`      | Production Firefox build (`.output/firefox-mv2`)                       |
| `pnpm build:mock`         | Chrome mock build (`.output/chrome-mv3-mock`)                          |
| `pnpm build:mock:firefox` | Firefox mock build (`.output/firefox-mv2-mock`)                        |
| `pnpm build:beta`         | Chrome tester build (`.output/chrome-mv3-beta`)                        |
| `pnpm build:beta:firefox` | Firefox tester build (`.output/firefox-mv2-beta`)                      |
| `pnpm zip:beta`           | Chrome tester zip                                                      |
| `pnpm zip:beta:firefox`   | Firefox tester zip                                                     |
| `pnpm check:bundle`       | Fail if production or beta output still contains fixtures              |
| `pnpm test`               | Vitest                                                                 |
| `pnpm e2e`                | Playwright against the mock build and saved fixtures, never live Pixiv |
| `pnpm lint`               | ESLint                                                                 |
| `pnpm typecheck`          | `tsc --noEmit` for the extension and the Worker                        |
| `pnpm api:dev`            | Local Worker on port 8787                                              |
| `pnpm api:migrate:local`  | Apply D1 migrations to local Wrangler                                  |
| `pnpm api:seed:local`     | Seed local D1 from the fixture posts                                   |

## Layout

```
src/
  entrypoints/
    popup/          React popup: mode, languages, and account
    profile/        Unlisted profile page
    browse/         Unlisted Browse page
    moderation/     Unlisted moderation page
    content.ts      Content-script entry; delegates to src/content
    background.ts   Service worker; talks to TranslationProvider
  content/          Pixiv DOM only: page detector, overlay, mode UIs
  lib/
    types.ts        Translation, TextRegion, TranslationCandidate, Token
    languages.ts    Shared language catalogue and display names
    provider/       TranslationProvider, MockProvider, RemoteProvider
    build-flags.ts  Compile-time mock or remote data source
    storage.ts      WXT storage for mode, language, session, and local progress
    study/          Minigame interface, word-order game, tokenizer
  styles/           Shared theme tokens and component classes
  fixtures/         Mock posts and saved Pixiv HTML
worker/             Cloudflare Worker, D1 migrations, local seed
e2e/                Playwright
docs/               Roadmap, workflow, architecture, style guide, ADRs, step guides
```

## Workflow

Follow [docs/WORKFLOW.md](docs/WORKFLOW.md). Short version: one branch per roadmap step (`step/NN-slug` from up-to-date `main`), small Conventional Commits that leave the tree green, then a validation guide in `docs/steps/`. Every agent commit keeps the human as author and includes that agent's attribution trailer. The agent never merges. Step 00 is the only work committed directly to `main`.

Skills: `start-step`, `finish-step`, `write-adr` (shared by Cursor and Claude Code).

## Definition of done

A step is done only when all of these are true:

1. Scope in [docs/ROADMAP.md](docs/ROADMAP.md) is implemented and nothing outside that scope shipped.
2. From step 01 onward, `pnpm lint`, `pnpm typecheck`, `pnpm test`, and both production builds pass.
3. `docs/steps/NN-slug.md` tells the user how to validate Chrome and Firefox.
4. The roadmap row says **Ready for review** while the user reviews locally and may ask for changes.
5. When the user asks for the pull request, the row is set to **Done** before the pull request is opened. GitHub review happens after that, and the user merges. The agent stops before merge.

## Never

- Commit to `main` (step 00 already did; it does not happen again).
- Merge, rebase onto `main`, or force-push.
- Add host permissions beyond `https://*.pixiv.net/*`, `https://i.pximg.net/*`, and the Worker origin from `WXT_API_BASE_URL` without an ADR.
- Commit secrets, `.env` files, or Pixiv session cookies.
- Commit personal data or machine-specific paths. That includes real names, personal emails, tester emails, IP addresses, account or session ids, absolute paths such as `/home/<user>/`, `/Users/<user>/`, and `C:\Users\<user>\`, and SSH host aliases. The public GitHub handle in existing repository URLs and gecko ids is allowed.
- Choose a database, cloud provider, or auth vendor without an explicit user decision (step 08).
- Re-host or download Pixiv images into the repo. Overlays store normalized regions only.
- Send CI or automated tests at live `pixiv.net`.
