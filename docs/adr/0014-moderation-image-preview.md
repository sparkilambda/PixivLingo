# ADR 0014: Moderation image preview

- Status: Proposed
- Date: 2026-12-27

## Context

Step 31 lets moderators review reports on `moderation.html`. A box diagram of normalized coordinates is not enough to judge whether a region sits on the right text. The moderator needs the artwork page image, with the current and suggested boxes drawn on top. PixivLingo does not store or re-host Pixiv images. `i.pximg.net` returns 403 unless the request carries a `https://www.pixiv.net/` Referer. An extension page cannot set that header on an `<img>` request by itself. The image URL also cannot be built from the artwork id alone, because the path includes a date and some files include a login token.

The user asked, while reviewing step 31, to try this preview on the moderation page.

## Decision

- The moderation page loads the page list from `https://www.pixiv.net/ajax/illust/:id/pages` with cookies omitted, then shows the `regular` master image for the region's page.
- The Worker report payload gains `pageIndex`. It still stores no image URL and no image bytes.
- The manifest requests host access to `https://www.pixiv.net/*` and `https://i.pximg.net/*`, plus `declarativeNetRequest`. A static rule sets `Referer: https://www.pixiv.net/` on requests to `i.pximg.net`.
- If the page list or the image fails, the row keeps the empty box diagram and the artwork link.
- Automated tests mock the Pixiv responses. They do not call live Pixiv.

## Options

| Option                                                              | Why it might fit                                                                                          | Why it might not                                                                                   |
| ------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| Fetch the Pixiv pages list at review time and show the master image | Uses the same image the overlay uses, including later pages and login-token filenames. Nothing is stored. | Needs host permissions, a Referer rule, and a live Pixiv request when a moderator opens the queue. |
| Save the image URL when a region is submitted                       | Avoids the pages-list request later.                                                                      | Older and seeded regions would have no URL. The Worker would store Pixiv URLs.                     |
| Ask the moderator to open the artwork                               | No new permission.                                                                                        | Slow, and easy to lose the report context.                                                         |
| Proxy images through the Worker                                     | The extension would not talk to `i.pximg.net`.                                                            | That re-hosts Pixiv images.                                                                        |

## Consequences

- Production and tester manifests gain Pixiv host permissions and `declarativeNetRequest`.
- The moderation page makes requests to Pixiv. Those requests omit cookies.
- Login-only works may fail to preview if Pixiv requires a signed-in Pixiv session. The artwork link remains.
- Browse-page thumbnails can reuse the same Referer rule later.

## Alternatives rejected

- Saving image URLs on regions was rejected because the preview can resolve the current master URL at review time, and the Worker should keep storing boxes and text only.
- Proxying images through the Worker was rejected because the project does not re-host Pixiv images.
- Leaving the empty box diagram as the only preview was rejected for this review, because a moderator cannot see where the region sits on the artwork.

## Addendum (2026-12-27, Browse thumbnails)

Step 33 shows a thumbnail on each Browse-page entry. The user asked to add those thumbnails, because the same Pixiv pages-list fetch and Referer rule were already validated on the moderation page.

- The Browse page reuses the pages-list fetch from `https://www.pixiv.net/ajax/illust/:id/pages` with cookies omitted, then shows the `small` image when present, otherwise `regular`. A tile fetches only when it scrolls into view.
- The Worker still stores no image URL and no image bytes. Nothing is proxied or re-hosted.
- No new permission is needed. The existing host access and `declarativeNetRequest` Referer rule already cover this.
- R-18 thumbnails are hidden by default. A page-level **Show R-18 thumbnails** toggle is stored locally. With the toggle on, a failed load shows a placeholder. R-18 posts make no Pixiv request unless the toggle is on.
- Pixiv's terms remain a constraint: the page displays Pixiv images in the user's browser and does not copy or redistribute them.
- Automated tests mock the Pixiv responses. They do not call live Pixiv.
