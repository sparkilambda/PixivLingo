# Style guide

PixivLingo uses one visual language on every extension surface: the popup, the profile page, the hover tooltip, the Translation, Study, and submit panels, the region editor, the **Add region** button, region outlines, the drawing preview, and the extension icon.

Tokens live in [`src/styles/theme.css`](../src/styles/theme.css). Shared component classes live in [`src/styles/components.css`](../src/styles/components.css). The popup CSS, the profile CSS, and the overlay CSS all import those files. A surface must not hard-code a hex color.

## Color scheme

Light and dark token sets follow `prefers-color-scheme`. The same values apply on `:root` (popup and later pages) and `:host` (the overlay shadow root). There is no in-popup theme override.

Text meets WCAG AA contrast against its surface in both schemes. Muted text uses `--popyomi-color-text-muted`.

## Tokens

| Token                              | Role                                                  |
| ---------------------------------- | ----------------------------------------------------- |
| `--popyomi-color-surface`          | Page, panel, and tooltip background                   |
| `--popyomi-color-surface-raised`   | Inputs, tiles, candidate cards, and hovered rows      |
| `--popyomi-color-text`             | Primary text                                          |
| `--popyomi-color-text-muted`       | Secondary text, original Japanese, metadata           |
| `--popyomi-color-border`           | Hairline borders                                      |
| `--popyomi-color-accent`           | Primary actions, pressed votes, active region outline |
| `--popyomi-color-accent-text`      | Text on an accent fill                                |
| `--popyomi-color-danger`           | Errors, destructive actions, unavailable translation  |
| `--popyomi-color-success`          | Correct study result                                  |
| `--popyomi-color-unavailable`      | "Translation unavailable"                             |
| `--popyomi-color-chip`             | Language chip fill                                    |
| `--popyomi-color-chip-text`        | Language chip text                                    |
| `--popyomi-color-listing-tag`      | Listing language pill fill                            |
| `--popyomi-color-listing-tag-text` | Listing language pill letters                         |
| `--popyomi-region-idle`            | Visible region outline at rest                        |
| `--popyomi-region-idle-contrast`   | Contrasting edge so the idle outline reads on artwork |
| `--popyomi-region-active`          | Region outline on hover or keyboard focus             |
| `--popyomi-region-active-fill`     | Light fill on hover or keyboard focus                 |
| `--popyomi-region-draw`            | Draw-mode highlight, pending box, drawing preview     |
| `--popyomi-region-pending`         | Fill behind a draw highlight or preview               |
| `--popyomi-shadow-panel`           | Tooltip, panel, and **Add region** shadow             |
| `--popyomi-focus-ring`             | `:focus-visible` ring                                 |

## Type, spacing, radius

- Font: system sans (`ui-sans-serif, system-ui, sans-serif`). Listing pills use `--popyomi-font-pixiv`, Pixiv's body stack.
- Scale: 12px metadata, 13px body (`--popyomi-font`), 15px shown translation, 18px popup title.
- Spacing uses a 4px grid: `--popyomi-space-1` through `--popyomi-space-4`.
- Radius: `--popyomi-radius-sm` (4px) for controls, `--popyomi-radius-md` (6px) for panels.
- The popup is 320px wide.

## Components

| Class                | Use                                                                                                                                                          |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `.popyomi-button`    | Default button. Variants: `.popyomi-button-primary`, `.popyomi-button-secondary`, `.popyomi-button-ghost`, `.popyomi-button-danger`, `.popyomi-button-icon`. |
| `.popyomi-input`     | Text fields, search, and selects.                                                                                                                            |
| `.popyomi-surface`   | Raised panel or tooltip.                                                                                                                                     |
| `.popyomi-chip`      | Language tag. Fill is `--popyomi-color-chip`, text is `--popyomi-color-chip-text`.                                                                           |
| `.popyomi-segmented` | Mode radio group drawn as a segmented control.                                                                                                               |

Disabled controls use reduced opacity and `cursor: default`. Every interactive element shows `--popyomi-focus-ring` on `:focus-visible`. A pressed `.popyomi-button` (`aria-pressed='true'`) uses the accent fill.

## Surfaces

- **Popup.** Header plus Mode, Languages, and Account. Mode is a segmented radio group. Languages is an ordered list with search, drag, and remove. A dragged row shifts slightly right and moves vertically within the list. A signed-in account shows **My profile**.
- **Profile.** Display name, or the username when none is set, then `@username`, join date, bio, profile links as site names in one wrapping row, region and translation counts, the current restriction, and recent activity with artwork links. The owner sees the same page as anyone else, plus **Edit profile** in the top right corner. Editing shows the display name, the bio, a drag-and-drop link list, and the privacy toggles. **Save profile** writes all of those fields. A moderator viewing another user sees **Time out 1 day**, **Time out 7 days**, **Ban**, or **Lift**.
- **Tooltip and panels.** `.popyomi-surface` with the shared type and colors. Panel buttons use `.popyomi-button` variants. **Close** is a ghost icon button. Translation and Study panels grow with a long original up to 420px, then wrap the text.
- **Candidate cards.** Each translation is a bordered card on `--popyomi-color-surface-raised`. The body shows the language chip, the text, and the author's display name, or the username when none is set. For a moderator, that name opens the author's profile. The footer holds thumbs-up and thumbs-down vote buttons with their counts, then Delete. A vote, delete, or sign-in error sits inside that card. A region-delete error sits under the panel header.
- **Pagination.** When a region has more than 3 candidates, Previous and Next sit under the cards with "Page x of y". The shown translation is first on page 1.
- **Study.** "Your sentence" is a dashed drop zone with a placeholder. Placed tiles use the accent border. "Word bank" tiles are raised chips with a stronger bottom border. **Check** is primary. **Clear** and **Show answer** are secondary. **Add translation** sits in a separated footer.
- **Add region.** Fixed at the bottom left, using the surface, border, and panel shadow.
- **Request translation.** Sits in Pixiv's Like bar, immediately left of Like, and uses that bar's text color and compact height. A gap before Like keeps the count with the request text. Like turning blue does not recolor the request text. The language sits in 「」, then the count. It hides whenever that bar is hidden.
- **Listing tags.** On a Pixiv listing thumbnail, each matching language is a separate pill at the bottom left. The row uses `.popyomi-listing-tags` and wraps rather than overflowing a narrow card. Each pill uses `.popyomi-listing-tag`: `--popyomi-color-listing-tag` fill, `--popyomi-color-listing-tag-text` letters (`rgb(245, 245, 245)`), bold 10px `--popyomi-font-pixiv` type, 16px height, and `0 6px` padding. The fill stays the light-theme indigo in dark mode so those letters keep contrast on the thumbnail. The group label is `Translated:` plus the English language names.
- **Regions.** In Translation and Study, every region has a visible outline that strengthens on hover or focus. Region ids are not shown. Disabled draws nothing.
- **Drawing.** The preview and pending box use `--popyomi-region-draw` and `--popyomi-region-pending`. The region editor keeps that preview, adds eight `--popyomi-region-draw` handles, and hides the original-text form while a redraw, move, or resize is in progress.

## Icon

The extension icon is a white lowercase "p" whose bowl is a speech bubble with a very round right side, and whose descending leg is the bubble's short tail, on an indigo rounded square. Small dents mark where the bowl meets the flatter top and where the tail joins the bowl. The tile uses `#4338ca`, the light-theme accent, and keeps that color in dark mode.

- Source: [`assets/icon.svg`](../assets/icon.svg). The 16px toolbar size uses [`assets/icon-16.svg`](../assets/icon-16.svg), which drops the text lines and thickens the stroke.
- PNGs: `public/icon/16.png`, `32.png`, `48.png`, and `128.png`. WXT copies them into the manifest `icons` map.
- After editing a source SVG, run `pnpm icons`. That script needs the system `rsvg-convert` command. Normal builds do not regenerate the PNGs.
- The popup header shows the 128px PNG at 24px, next to the **PixivLingo** heading. The image is decorative.
