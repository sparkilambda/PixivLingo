<p align="center">
  <img src="assets/icon.svg" alt="" width="72" height="72" />
</p>

# PixivLingo

PixivLingo is a Chrome and Firefox extension that puts translations on Pixiv
artwork and uses those translations to help you learn Japanese.

## What it does

On a Pixiv artwork page, PixivLingo draws boxes around text that someone has
already marked. You choose one mode in the popup:

- **Translation.** Hover a box to see the translation in your preferred
  language. Click it to see other translations and to rate them.
- **Study.** The same boxes open a word-order game instead of showing the
  translation. You rebuild the sentence from shuffled words.
- **Disabled.** The extension does nothing on the page.

You can read translations without an account. Adding a text region, submitting a
translation, or voting needs a signed-in account.

## Install

PixivLingo is in a closed beta. There is no public store listing yet.

- **Chrome.** Testers install from a private Chrome Web Store listing. Ask to be
  added as a trusted tester, then open the store URL you were sent.
- **Firefox.** Testers install a signed `.xpi` file. You need Firefox 140 or
  later. Each new tester build is a new file; reinstall it when you receive one.

Public Chrome and Firefox listings come later.

## Using PixivLingo

1. Open the PixivLingo popup from the browser toolbar.
2. Pick **Translation**, **Study**, or **Disabled**.
3. Under **Languages**, search, add, reorder, and remove the languages you want.
   The first language that has a translation is the one hover and Study use.
4. Sign in or create an account if you want to add regions, submit translations,
   or vote. You can still read translations while signed out.
5. Open a Pixiv artwork. In Translation, hover a box for the preferred
   translation, then click for the original text, other translations, and
   ratings. In Study, click a box to play the word-order game.
6. **Add region** lets you draw a box on the image and type the original
   Japanese. After the region exists, **Add translation** asks for a language
   and the translated text.
7. **My profile** in the popup opens your profile. You can set a display name
   there. Until you do, your translations show your username.

Moderators can correct a region's original text, remove a region or a
translation, and time out or ban an account from the profile page.

## Privacy

PixivLingo stores your mode, language list, and signed-in session in the
browser. When you use Translation or Study, it sends the artwork id to the
PixivLingo API so the extension can load that post's regions. Submitting,
voting, and signing in send the text and account details those actions need.
Pixiv images are never copied or stored. The extension keeps box positions and
text only. The full policy is in [docs/PRIVACY.md](docs/PRIVACY.md).

## Limitations and feedback

- Overlays run on Pixiv artwork pages only.
- Original text is Japanese.
- Public store listings are not available yet.

Report bugs and ask questions on
[GitHub Issues](https://github.com/sparkilambda/PixivLingo/issues).

## Contributing

PixivLingo is built one roadmap step at a time. Read
[docs/WORKFLOW.md](docs/WORKFLOW.md) before you open a pull request.

### Prerequisites

- [Node.js](https://nodejs.org/) 24 (see [`.nvmrc`](.nvmrc))
- [pnpm](https://pnpm.io/) 12
- Current Chrome or Chromium, and Firefox 140 or later

From the repository root:

```text
pnpm install
cp .env.example .env
```

`.env` is not committed. Mock builds can omit `WXT_API_BASE_URL`. Every other
build needs it.

### Quick start without a backend

Mock builds use fixture posts and do not need the Worker:

```text
pnpm dev:mock
pnpm dev:mock:firefox
```

Load the unpacked Chrome build from `.output/chrome-mv3-mock`, or load
`.output/firefox-mv2-mock/manifest.json` as a temporary add-on in
`about:debugging`. Then open a fixture artwork such as
`https://www.pixiv.net/en/artworks/127177883`. Fixture boxes are placeholders
and will not line up with the real drawing.

### Running the local Worker

Ordinary `pnpm dev` talks to the Worker named in `.env`. For local review, keep
`WXT_API_BASE_URL=http://localhost:8787`, then:

```text
pnpm api:migrate:local
pnpm api:seed:local
pnpm api:dev
```

Leave the Worker running and start `pnpm dev` or `pnpm dev:firefox` in another
terminal. Seed data includes artwork `127177883`.

### Checks

```text
pnpm lint
pnpm typecheck
pnpm test
pnpm build
pnpm build:firefox
pnpm e2e
```

Playwright uses saved HTML fixtures. Tests never open live `pixiv.net`. The
first e2e run needs `pnpm exec playwright install chromium`.

### How work is organized

- [docs/ROADMAP.md](docs/ROADMAP.md) lists the steps. Each step is one
  `step/NN-slug` branch cut from up-to-date `main`.
- Commits use Conventional Commits (`feat:`, `fix:`, `docs:`, and so on).
- A new permission, dependency category, storage choice, or backend needs an
  ADR in [`docs/adr/`](docs/adr/).
- Pull requests use [the repository template](.github/pull_request_template.md).
- Architecture, visual tokens, and the privacy policy live in
  [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md),
  [docs/STYLEGUIDE.md](docs/STYLEGUIDE.md), and
  [docs/PRIVACY.md](docs/PRIVACY.md).

### Ground rules

- Do not commit Pixiv images. Fixtures are markup and JSON.
- Do not commit secrets, `.env` files, Pixiv session cookies, personal data, or
  machine-specific paths.
- Keep permissions as small as the current step needs.
- AI coding agents follow [AGENTS.md](AGENTS.md).

### Project layout

```text
src/       Extension: popup, content script, background worker, overlay
worker/    Cloudflare Worker, D1 migrations, local seed
e2e/       Playwright tests against saved fixtures
docs/      Roadmap, workflow, architecture, style guide, ADRs, step guides
```

## License

PixivLingo is free software under the
[GNU Affero General Public License, version 3 or later](LICENSE). If you
distribute a modified version, or run a modified Worker as a network service,
you must offer the corresponding source under the same license.
