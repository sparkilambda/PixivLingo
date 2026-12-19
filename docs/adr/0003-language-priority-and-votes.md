# ADR 0003: Language priority list and local votes

- Status: Proposed
- Date: 2026-12-19

## Context

Step 06 shows translations on artwork regions. Step 02 stored a single preferred language in `local:preferredLanguage`, and the original step 06 text used English as a fallback when that language was missing. While planning step 06, the user asked to select several languages and order them, with that order as the only fallback. Step 06 also needs votes that stay in the browser. [ADR 0002](0002-settings-storage.md) still covers the `storage` permission and `local:mode`. This record replaces the `preferredLanguage` part of that ADR. Status stays Proposed until the pull request is reviewed.

## Decision

- Persist an ordered list in WXT `local` storage as `local:preferredLanguages`. The default is `['en']`. Drop unknown codes and duplicates when reading. An empty list reads as `['en']`. At least one language stays selected in the popup.
- If `local:preferredLanguages` is missing, read the old `local:preferredLanguage` value once as a one-item list. Do not delete the old key.
- Hover picks the highest-scored candidate in the first listed language that has one. If none of the listed languages has a candidate, the translation is unavailable and the original is shown. English is not a special fallback.
- Persist votes in `local:votes` as a map of candidate id to `1` or `-1`. Votes stay on this device. The content script also calls `TranslationProvider.rate` through the background worker. `MockProvider.rate` stores nothing. Display order still follows the provider score until step 11.

## Options

| Option                                                  | Why it might fit                                                                      | Why it might not                                                                 |
| ------------------------------------------------------- | ------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| Ordered `local:preferredLanguages` plus `local:votes`   | Matches the user's language order, survives restarts, and keeps votes on this device. | Settings and votes do not follow the user to another browser profile.            |
| Keep `local:preferredLanguage` and fall back to English | No popup change.                                                                      | The user asked to drop the single language and the English fallback.             |
| Fall back to English after the listed languages         | A translation would appear more often.                                                | The user said the listed order is the only fallback.                             |
| Keep votes in memory only                               | No extra storage key.                                                                 | A reload would lose the vote, which is weaker for local review.                  |
| WXT `sync` for languages and votes                      | Values would follow a signed-in browser profile.                                      | Sync has tight quotas and is unnecessary while votes must not leave the browser. |

## Consequences

- The popup replaces the single language select with checkboxes and move-up / move-down controls.
- The content script watches `local:preferredLanguages` and `local:votes`.
- A reader who already stored `local:preferredLanguage` keeps that language as the first (and only) entry until they change the list.
- Step 11 can still change ranking later without moving votes off the device.

## Alternatives rejected

- Keeping a single preferred language was rejected because the user asked for several languages in priority order.
- An English fallback after the listed languages was rejected because the listed order is the only fallback.
- Memory-only votes were rejected because local storage keeps a vote across reloads without sending it anywhere.
- `sync` was rejected because cross-device settings are not required and votes must not leave the browser.
