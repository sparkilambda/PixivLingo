# ADR 0011: Remote-only builds and the mock compile-time flag

- Status: Proposed
- Date: 2026-12-21

## Context

Step 09 shipped a popup **Data source** setting. `local:providerSource` defaulted to `mock`, and `RemoteProvider` ran only when that setting was `remote` and the build had `WXT_API_BASE_URL`. [ADR 0005](0005-remote-api-and-sessions.md) recorded that switch so CI and local review could stay on fixtures. Steps 10–14 kept the same default.

Step 15 of [docs/ROADMAP.md](../ROADMAP.md) makes production Chrome and Firefox builds always talk to the Worker. Mock stays available for unit tests, Playwright, and local review, but only through a compile-time flag, so `MockProvider` and the fixtures are left out of production bundles. This record supersedes the mock/remote setting in ADR 0005: `local:providerSource`, the popup fieldset, and the fallback to mock when remote is selected without an API URL. Sessions and the host permission in that record still stand. The auth routes were already superseded by [ADR 0010](0010-password-sign-in.md).

On 2026-12-21, while planning step 15, the user decided two points the roadmap left open: CI reads the production API origin from the GitHub Actions repository variable `WXT_API_BASE_URL`, and `pnpm dev` follows the same URL rule as the production builds.

## Decision

- Production builds and ordinary dev always use `RemoteProvider`. `pnpm build`, `pnpm build:firefox`, `pnpm dev`, and `pnpm dev:firefox` fail when `WXT_API_BASE_URL` is unset, blank, or not an `http` or `https` URL. A remote build never falls back to mock.
- `WXT_USE_MOCK=true` turns mock on. Any other value, or no value, means remote. `wxt.config.ts` writes `'true'` or `'false'` so Vite replaces `import.meta.env.WXT_USE_MOCK` with a constant. `src/lib/provider/select.ts` loads `MockProvider` with a dynamic `import()` only on that branch.
- Mock builds may omit `WXT_API_BASE_URL`. When the URL is unset, the manifest still requests only `storage`.
- Mock output goes to `.output/chrome-mv3-mock` and `.output/firefox-mv2-mock` (dev adds the usual `-dev` suffix before `-mock`). A mock build does not overwrite a production folder.
- Unit tests set `WXT_USE_MOCK=true`. `pnpm e2e` runs `pnpm build:mock` and loads `.output/chrome-mv3-mock`. Local fixture review uses `pnpm build:mock`, `pnpm build:mock:firefox`, `pnpm dev:mock`, or `pnpm dev:mock:firefox`.
- `pnpm check:bundle` scans `.output/chrome-mv3` and `.output/firefox-mv2` for a fixture marker compiled into `src/fixtures/posts.ts`. Either folder missing, or any file containing the marker, fails the check. If a mock output folder exists, the check also fails when that folder lacks the marker.
- CI sets `WXT_API_BASE_URL` from the repository variable of the same name for the production builds, then runs `pnpm check:bundle`. The variable is a public origin, not a secret. `.env` stays untracked.
- Remove `local:providerSource` and the popup **Data source** fieldset. A leftover stored value is ignored. There is no runtime switch back to mock.
- The URL check runs in a WXT `build:before` hook, not at the top level of `wxt.config.ts`, so Vitest can load the config without requiring an API URL.

## Options

| Option                                                   | Why it might fit                                                                      | Why it might not                                                                                  |
| -------------------------------------------------------- | ------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| Compile-time `WXT_USE_MOCK` flag                         | Production bundles drop mock. Tests and review keep fixtures without a popup control. | Reviewers must pick the mock scripts. A production build needs the API URL.                       |
| Keep the popup **Data source** setting, default remote   | Users and reviewers can switch without rebuilding.                                    | Mock and fixtures stay in every production bundle. A store build could still serve fixtures.      |
| Runtime flag in extension storage, hidden from the popup | Avoids a rebuild for local review.                                                    | The production bundle still contains mock. A stored value could send a store install to fixtures. |
| Separate mock entry in the manifest                      | Clear split between review and release.                                               | Two extensions to load, and e2e would need a second packaging path.                               |
| Commit `.env.production` with the Worker URL             | CI and local production builds need no extra variable.                                | The repo forbids committing `.env` files. The origin belongs in untracked env or a CI variable.   |

## Consequences

- A store or unpacked production build always calls the Worker named by `WXT_API_BASE_URL`. The manifest gains that host permission. Without the variable, the production and ordinary dev commands fail instead of shipping a mock-only extension.
- Fixture review uses the mock scripts and the `-mock` output folders. Playwright keeps using saved Pixiv HTML and mock data. Automated tests still do not call live Pixiv. Production `pnpm e2e` is no longer `pnpm build`.
- CI fails until the repository variable `WXT_API_BASE_URL` is set to the deployed Worker origin.
- `local:providerSource` is unused. Mock submissions and mock votes stay on `local:mockSubmissions` and `local:votes` for mock builds only.
- [ADR 0005](0005-remote-api-and-sessions.md) still describes sessions and the Worker host permission. Its mock/remote setting no longer applies.

## Alternatives rejected

- Keeping the popup data-source switch was rejected because production builds must not ship fixtures, and a store user should not be able to select mock.
- Defaulting ordinary `pnpm dev` to mock when the API URL is unset was rejected so local remote review matches production. Fixture review uses the mock scripts.
- Writing the Worker URL into a committed env file was rejected because `.env` files stay untracked. CI uses a repository variable.
- Leaving mock in the production bundle behind a dead branch was rejected because the step requires `MockProvider` and the fixtures to be absent from those bundles, which `pnpm check:bundle` verifies.
