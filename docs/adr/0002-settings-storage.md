# ADR 0002: Settings storage and content-script scope

- Status: Proposed
- Date: 2026-12-18

## Context

Step 02 stores the popup mode and preferred language, and a content script must see those values change in an open tab. That needs a storage permission, a storage area, and a match pattern for the content script. Host access must stay inside `https://*.pixiv.net/*` and `https://i.pximg.net/*`. The user chose, while this step was planned, to run the content script on all of `https://www.pixiv.net/*` so a later step can follow SPA navigation onto artwork pages. Status stays Proposed until the pull request is reviewed.

## Decision

- Request the `storage` permission only. Do not add host permissions beyond the content-script match.
- Persist `mode` and `preferredLanguage` in WXT `local` storage (`local:mode`, `local:preferredLanguage`). Defaults are Disabled and English.
- Match the content script on `https://www.pixiv.net/*`. Page detection in step 03 decides whether the current URL is an artwork.

## Options

| Option                                                      | Why it might fit                                                                                       | Why it might not                                                                                                              |
| ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------- |
| `storage` permission + WXT `local`                          | Survives browser restarts, stays on this device, and works the same in Chrome and Firefox through WXT. | Settings do not follow the user to another browser profile.                                                                   |
| WXT `sync`                                                  | Mode and language would follow a signed-in browser profile.                                            | Sync has tight quotas, needs the same `storage` permission, and is unnecessary while the only settings are mode and language. |
| WXT `session`                                               | Avoids writing durable settings.                                                                       | Reloading the popup after a browser restart would lose the last mode and language, which step 02 requires.                    |
| Content script on `https://www.pixiv.net/*`                 | The script is already loaded when Pixiv's SPA later navigates to `/artworks/:id`.                      | The script also loads on non-artwork Pixiv pages. Disabled mode and a later page detector keep it idle there.                 |
| Content script on `https://www.pixiv.net/*/artworks/*` only | Narrower injection.                                                                                    | A full document load is required to enter an artwork URL. Pixiv SPA navigations would miss the script until a reload.         |

## Consequences

- The production manifest gains the `storage` permission and a content script matched to `https://www.pixiv.net/*`.
- Popup and content script share one storage module. The content script watches `local:mode` and does not need a background message to notice a change.
- `sync` can be reconsidered later without changing the popup controls, because the storage keys stay the same.
- Step 03 can detect artwork URLs without widening the match pattern again.

## Alternatives rejected

- `sync` was rejected because cross-device settings are not required yet and local storage already survives restarts.
- `session` was rejected because the last mode and language must still be there after the browser restarts.
- Artwork-only matches were rejected because Pixiv is a SPA and the content script would miss in-app navigation to an artwork.
