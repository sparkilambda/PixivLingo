# ADR 0001: Extension toolchain

- Status: Proposed
- Date: 2026-12-18

## Context

Step 01 scaffolds the extension. [AGENTS.md](../../AGENTS.md) already names the stack: WXT, TypeScript, React, Tailwind, pnpm, Vitest, Playwright, ESLint, and Prettier. This record captures that choice, the alternatives, and the constraints that follow. The user asked for this ADR when step 01 started. Status stays Proposed until the pull request is reviewed.

The scaffold needs one codebase that builds a Chrome MV3 extension and a Firefox extension, a popup UI, unit tests, and an end-to-end smoke test that never opens live Pixiv.

## Decision

Use this toolchain:

- WXT builds both browsers from `src/entrypoints/`.
- React renders the popup. `@wxt-dev/module-react` wires the Vite React plugin.
- Tailwind CSS v4 styles the UI through `@tailwindcss/vite`. There is no `tailwind.config.js`.
- TypeScript 6 typechecks the project. typescript-eslint does not support TypeScript 7 yet, because that release has no compiler API.
- pnpm installs dependencies. `pnpm-workspace.yaml` is the allowlist for dependency install scripts.
- Vitest runs unit tests with the `WxtVitest` plugin and happy-dom.
- Playwright loads the built Chrome extension and checks the popup. Firefox cannot load an unpacked extension in Playwright, so Firefox is validated by hand.
- ESLint and Prettier lint and format. `pnpm lint` runs both.

## Options

| Option                           | Why it might fit                                                                                      | Why it might not                                                                                                 |
| -------------------------------- | ----------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| WXT + React + Tailwind, as above | One config emits Chrome MV3 and Firefox builds. File-based entrypoints match the layout in AGENTS.md. | WXT is younger than a hand-rolled bundler, and its output paths can change between versions.                     |
| Plasmo                           | Also targets Chrome and Firefox, with React examples.                                                 | Less direct control over entrypoints and the Firefox manifest, and a smaller fit with the planned `src/` layout. |
| Vite plus hand-written manifests | Full control, no framework.                                                                           | Two manifests, two dev servers, and reload logic the project would have to maintain.                             |
| Vue or Svelte instead of React   | Both work with WXT.                                                                                   | AGENTS.md already chose React, and the popup and later overlay UIs are specified as React.                       |
| Plain CSS instead of Tailwind    | No extra dependency.                                                                                  | The overlay and popup will share spacing and color rules; utility classes keep that in one place.                |
| Jest instead of Vitest           | Familiar runner.                                                                                      | Vitest shares Vite's config with WXT, including aliases and the fake browser API.                                |
| Cypress instead of Playwright    | Can drive a browser UI.                                                                               | Playwright's persistent Chromium context can load an unpacked MV3 extension and open its popup.                  |

## Consequences

- Contributors need Node 24 and pnpm. `pnpm install` generates `.wxt/` through `wxt prepare`.
- Chrome production output is `.output/chrome-mv3`. Firefox production output is `.output/firefox-mv2`.
- The step 01 manifest requests no permissions and no host access. Later steps add Pixiv matches under the existing permission rule.
- CI can run lint, typecheck, unit tests, both builds, and the Chromium smoke test without contacting Pixiv.
- TypeScript stays on 6.x until typescript-eslint supports a later compiler API.
- A future WXT upgrade has to re-check the Firefox output directory and update the docs if it changes.

## Alternatives rejected

- Plasmo was rejected because WXT's entrypoint layout and dual-browser builds match the planned source tree more closely.
- Hand-written Vite manifests were rejected because they duplicate browser packaging that WXT already does.
- Vue and Svelte were rejected because the project source of truth already specifies React.
- Plain CSS was rejected because Tailwind is the styling choice already recorded for the popup and overlay.
- Jest was rejected because Vitest reuses the WXT Vite pipeline.
- Cypress was rejected because Playwright can load the built Chrome extension and assert on the popup page.
