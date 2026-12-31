# ADR 0012: Test distribution for Chrome and Firefox

- Status: Proposed
- Date: 2026-12-22
- Tester Worker superseded by [ADR 0013](0013-deploy-environments.md) (2026-12-26).

## Context

Step 24 of [docs/ROADMAP.md](../ROADMAP.md) packages a tester build and keeps it available to a few users. Chrome and Firefox do not offer the same limited-distribution tools. Chrome Web Store can hide a listing and restrict install to trusted testers. addons.mozilla.org has no tester allowlist: a listed add-on is public, and a hidden listing is visible only to the authors. Firefox release builds also refuse an unsigned add-on.

On 2026-12-22, while planning this step, the user chose: replace Release prep with this tester step, keep the privacy policy in the repo until the landing page exists, share Firefox tester builds as a signed `.xpi` with manual reinstall, and point tester builds at the staging Worker.

This record covers the Chrome private listing, Firefox unlisted signing, the beta channel flag, the gecko add-on ids, and the staging Worker. It adds no new host permission beyond the Worker origin already required by [ADR 0011](0011-remote-only-builds.md). Status stays Proposed until the pull request is reviewed.

## Decision

- Tester packages use `WXT_RELEASE_CHANNEL=beta`. The manifest name is `PixivLingo BETA`, and the description includes `THIS EXTENSION IS FOR BETA TESTING`, so a later public listing is not treated as repetitive content. Output goes to `.output/chrome-mv3-beta` and `.output/firefox-mv2-beta`. The version comes from `package.json`.
- Tester builds require `WXT_API_BASE_URL` and talk to the staging Worker `pixiv-lingo-api-staging`. They do not use mock fixtures. The staging target is superseded by [ADR 0013](0013-deploy-environments.md) (2026-12-26): tester builds talk to the production Worker.
- Chrome testers install from a **Private** Chrome Web Store listing. Trusted tester emails are Google Accounts listed on the publisher account. Unlisted visibility is not used: anyone with that store URL could install.
- Firefox testers receive a signed unlisted `.xpi`. Mozilla signs the package through AMO self-distribution. The file is shared directly. There is no `update_url`. Each new tester build needs a higher version, and testers reinstall.
- Firefox manifests set `browser_specific_settings.gecko.id` to `pixiv-lingo@sparkilambda` for the future public listing and `pixiv-lingo-beta@sparkilambda` for the tester listing, so both can be installed together. `strict_min_version` is `140.0`, the first desktop Firefox with built-in data-collection consent. Required `data_collection_permissions` are `authenticationInfo`, `personallyIdentifyingInfo`, `browsingActivity`, and `websiteContent`.
- The privacy policy lives in [docs/PRIVACY.md](../PRIVACY.md). Chrome uses the GitHub URL of that file until step 27 republishes it on the landing page.
- CI builds the beta packages. It does not upload to either store and does not hold store credentials.

## Options

| Option                                    | Why it might fit                                                                       | Why it might not                                                                          |
| ----------------------------------------- | -------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| Chrome Private with trusted testers       | Only named Google Accounts can install. Matches a closed test.                         | Testers must sign into Chrome with that account. The trusted-tester list is account-wide. |
| Chrome Unlisted                           | Easy to share one store URL.                                                           | Anyone with the URL can install. The test would not stay limited to a few users.          |
| Firefox unlisted `.xpi`, manual reinstall | AMO can sign without a public listing. Direct file sharing keeps the group small.      | Testers reinstall each new version.                                                       |
| Firefox self-hosted `update_url`          | Testers would get automatic updates.                                                   | Needs a hosted update manifest and `.xpi` files. Extra hosting for a handful of testers.  |
| Test against the production Worker        | Testers would see the same data as a later public build.                               | A tester bug or a bad submission would land in production D1.                             |
| Test against the staging Worker           | Tester traffic stays off production. Staging already exists in `worker/wrangler.toml`. | Staging data is separate, so testers do not see production submissions.                   |

## Consequences

- A Chrome tester install needs a developer account, a private listing, a privacy policy URL, and a completed store review. The same policy checks apply as for a public listing.
- A Firefox tester install needs an AMO account, unlisted signing, and a signed `.xpi`. Release Firefox will not load an unsigned package.
- The public listing in step 27 uses the release gecko id, the production Worker, and a public Chrome visibility. The beta listing can stay private beside it.
- Staging must be deployed and migrated before testers can sign in or load regions. After [ADR 0013](0013-deploy-environments.md), testers use the production Worker, and staging is an operator-only pre-release check.
- Store screenshots, automated store upload, and a Firefox update manifest stay follow-ups.

## Addendum (2026-12-31, Popyomi rebrand)

Step 37 renamed the product to Popyomi. The decision text above still names the identifiers that shipped in step 24.

- The beta manifest name is `Popyomi BETA`. The release name is `Popyomi`.
- The gecko ids are `popyomi@sparkilambda` for the future public listing and `popyomi-beta@sparkilambda` for the tester listing.
- A Firefox add-on id change is a new add-on. Testers who installed `pixiv-lingo-beta@sparkilambda` must install the new id. The old id does not update to the new one.
- Tester and public builds still talk to the production Worker, now named `popyomi-api`.

## Alternatives rejected

- Chrome Unlisted was rejected because a forwarded store URL would let anyone install the tester build.
- A self-hosted Firefox update manifest was rejected because a few testers can reinstall a signed `.xpi`, and hosting updates is extra work this step does not need.
- Testing against the production Worker was rejected so tester traffic and submissions stay on staging. [ADR 0013](0013-deploy-environments.md) later chose production for tester builds (2026-12-26).
