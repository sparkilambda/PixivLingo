# Style guide

PixivLingo uses one visual language on every extension surface: the popup, the hover tooltip, the Translation, Study, and submit panels, the **Add region** button, region outlines, and the drawing preview. Later pages, such as the step 20 profile, use the same tokens and component classes.

Tokens live in [`src/styles/theme.css`](../src/styles/theme.css). Shared component classes live in [`src/styles/components.css`](../src/styles/components.css). The popup CSS and the overlay CSS both import those files. A surface must not hard-code a hex color.

## Color scheme

Light and dark token sets follow `prefers-color-scheme`. The same values apply on `:root` (popup and later pages) and `:host` (the overlay shadow root). There is no in-popup theme override.

Text meets WCAG AA contrast against its surface in both schemes. Muted text uses `--pl-color-text-muted`.

## Tokens

| Token                       | Role                                                  |
| --------------------------- | ----------------------------------------------------- |
| `--pl-color-surface`        | Page, panel, and tooltip background                   |
| `--pl-color-surface-raised` | Inputs, chips, tiles, and hovered rows                |
| `--pl-color-text`           | Primary text                                          |
| `--pl-color-text-muted`     | Secondary text, original Japanese, metadata           |
| `--pl-color-border`         | Hairline borders                                      |
| `--pl-color-accent`         | Primary actions, pressed votes, active region outline |
| `--pl-color-accent-text`    | Text on an accent fill                                |
| `--pl-color-danger`         | Errors, destructive actions, unavailable translation  |
| `--pl-color-success`        | Correct study result                                  |
| `--pl-color-unavailable`    | "Translation unavailable"                             |
| `--pl-region-idle`          | Visible region outline at rest                        |
| `--pl-region-idle-contrast` | Contrasting edge so the idle outline reads on artwork |
| `--pl-region-active`        | Region outline on hover or keyboard focus             |
| `--pl-region-active-fill`   | Light fill on hover or keyboard focus                 |
| `--pl-region-draw`          | Draw-mode highlight, pending box, drawing preview     |
| `--pl-region-pending`       | Fill behind a draw highlight or preview               |
| `--pl-shadow-panel`         | Tooltip, panel, and **Add region** shadow             |
| `--pl-focus-ring`           | `:focus-visible` ring                                 |

## Type, spacing, radius

- Font: system sans (`ui-sans-serif, system-ui, sans-serif`).
- Scale: 12px metadata, 13px body (`--pl-font`), 15px shown translation, 18px popup title.
- Spacing uses a 4px grid: `--pl-space-1` through `--pl-space-4`.
- Radius: `--pl-radius-sm` (4px) for controls, `--pl-radius-md` (6px) for panels.
- The popup is 320px wide.

## Components

| Class           | Use                                                                                                                                 |
| --------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `.pl-button`    | Default button. Variants: `.pl-button-primary`, `.pl-button-secondary`, `.pl-button-ghost`, `.pl-button-danger`, `.pl-button-icon`. |
| `.pl-input`     | Text fields, search, and selects.                                                                                                   |
| `.pl-surface`   | Raised panel or tooltip.                                                                                                            |
| `.pl-chip`      | Language tag.                                                                                                                       |
| `.pl-segmented` | Mode radio group drawn as a segmented control.                                                                                      |

Disabled controls use reduced opacity and `cursor: default`. Every interactive element shows `--pl-focus-ring` on `:focus-visible`.

## Surfaces

- **Popup.** Header plus Mode, Languages, and Account. Mode is a segmented radio group. Languages is an ordered list with search, drag, and remove. A dragged row shifts slightly right and moves vertically within the list.
- **Tooltip and panels.** `.pl-surface` with the shared type and colors. Candidate cards and pagination stay in step 17.
- **Add region.** Fixed button using the surface, border, and panel shadow.
- **Regions.** In Translation and Study, every region has a visible outline that strengthens on hover or focus. Region ids are not shown. Disabled draws nothing.
- **Drawing.** The preview and pending box use `--pl-region-draw` and `--pl-region-pending`.
