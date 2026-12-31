# Store listing copy

Paste these fields by hand. Icons come from `public/icon/`. The privacy policy is [PRIVACY.md](PRIVACY.md). Until the landing page exists, Chrome uses the GitHub URL of that file:

`https://github.com/sparkilambda/Popyomi/blob/main/docs/PRIVACY.md`

The repository must be public for that URL to open. After this step merges, wait until `docs/PRIVACY.md` is on `main` before submitting the listing.

Tester packages use the beta channel. The Chrome listing name is **Popyomi BETA**. The description must include `THIS EXTENSION IS FOR BETA TESTING`.

## Short description

Translations on Pixiv artwork, for learning Japanese.

## Long description

Popyomi, for Pixiv. Popyomi is not created or distributed by pixiv Inc.

Popyomi puts translations on Pixiv artwork and uses those translations for Japanese study.

Choose Translation to hover a text region for your preferred language, then click for other translations and ratings. Choose Study to open a word-order game on the same regions. Choose Disabled to leave the page unchanged.

You can add a region, submit a translation, rate other people's translations, and ask for an artwork to be translated into a language. A signed-in account is required to submit, vote, or request a translation. The Browse page lists translated posts, requested posts, recent translations, and untranslated regions. On Pixiv listing pages, thumbnails that have a translation in one of the user's languages show those language codes.

THIS EXTENSION IS FOR BETA TESTING

## Single purpose

Show translations on Pixiv artwork and use those translations for Japanese study.

## Permission justifications

| Permission                                     | Why it is needed                                                                                                 |
| ---------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| `storage`                                      | Saves the mode, language list, and signed-in session on this device.                                             |
| `declarativeNetRequest`                        | Sets a Pixiv Referer on `i.pximg.net` image requests so the moderation preview and Browse thumbnails can load.   |
| Content-script match `https://www.pixiv.net/*` | The content script runs on Pixiv pages and draws the overlay on artwork.                                         |
| `https://www.pixiv.net/*`                      | The moderation page and the Browse page read an artwork's page list so they can show the image.                  |
| `https://i.pximg.net/*`                        | The moderation page loads the artwork master image. The Browse page loads a thumbnail.                           |
| Worker origin from `WXT_API_BASE_URL`          | The background worker reads and writes translations on the Popyomi API. Tester builds use the production Worker. |

The production and tester manifests request `storage`, `declarativeNetRequest`, Pixiv hosts, and the Worker host that was compiled in. They do not request `<all_urls>`.

## Chrome data-use disclosures

Certify limited use. The extension collects:

- Personally identifiable information: email address, username, display name, bio, and profile links.
- Authentication information: password at sign-in or sign-up, and the session token.
- Website content: original Japanese text and translations submitted from an artwork, plus report reasons, notes, suggested region edits, translation requests, and the artwork title, artist name, artist id, and R-18 status.
- Web history: the artwork id of the Pixiv page the user is viewing, sent so the Worker can return that post's regions, and the artwork ids of thumbnails visible on Pixiv listing pages, sent so the Worker can mark which of those artworks have translations.

The extension does not collect health, financial, location, or personal communications data. It does not sell user data. It does not use data for advertising or credit decisions.

## Firefox data-collection answers

The Firefox manifest already declares these required categories:

- `authenticationInfo`: username, password, and session token.
- `personallyIdentifyingInfo`: email address, display name, bio, and profile links.
- `browsingActivity`: the Pixiv artwork id of the page being viewed, and the artwork ids of thumbnails visible on listing pages.
- `websiteContent`: original Japanese text, submitted translations, report notes, suggested region edits, translation requests, and saved artwork title, artist name, artist id, and R-18 status.

`technicalAndInteraction` is not declared. The extension does not send crash reports or usage metrics.

## Fields still pasted in by hand

Chrome Web Store:

- Developer account registration and the one-time fee.
- Store listing name, short description, and long description.
- Category, language, and screenshots. Screenshots are a follow-up and must not re-host Pixiv images.
- Privacy policy URL.
- Single-purpose statement and permission justifications.
- Data-use checkboxes that match the disclosures above.
- Distribution visibility **Private**, plus trusted tester Google Account emails.
- The uploaded zip from `pnpm zip:beta`.

Firefox Add-ons:

- AMO account and API keys for unlisted signing.
- Unlisted / self-distribution, not a public listing.
- The signed `.xpi` after `web-ext sign --channel=unlisted` or a Developer Hub upload.
- Data-collection answers that match the manifest categories above.
- License: **GNU Affero General Public License v3.0 or later**. If that name is missing from the AMO list, choose Custom and paste the text from `LICENSE`.
- Source zip if AMO asks for it. `pnpm zip:beta:firefox` writes `.output/popyomi-<version>-sources.zip`, which includes `README.md` and `LICENSE`.
