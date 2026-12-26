# Step 30: Region owner edits

- Branch: `step/30-region-owner-edits`
- Status: Ready for review

## What changed

- Adding and editing a region use one editor. **Add region** opens the draw layer. After the first draw, the layer stays open, the box shows eight handles, and the original-text form appears. Redrawing, moving, or resizing hides the form until the gesture ends. Submitting the text closes the editor.
- **Edit** in the Translation panel opens the same editor with the current box and original text. Save sends the changed text, box, or both. Escape or Cancel returns to the panel with nothing saved.
- The author of a region can edit it until the region has a non-deleted translation. A moderator can always edit. Anyone else does not see **Edit**.
- `PATCH /v1/regions/:id` accepts `{ original?, box? }` and replaces `PUT /v1/regions/:id/original`. The Worker uses the same author `NOT EXISTS` rule as author delete. Each successful edit writes one `edit_region` audit row. No migration was added.
- `TranslationProvider`, Mock, Remote, and the content-script messages send the region changes. Mock lets the local user edit their own stored region while it has no translations.
- [ADR 0008](../adr/0008-roles-deletion-and-restrictions.md) and [ADR 0006](../adr/0006-submissions-and-moderation-flags.md) have addenda for the edit rule and the new drawing flow.

## Prerequisites

- Node 24 and pnpm 12. From the repo root: `pnpm install`.
- Current Chrome or Chromium, and Firefox.
- Copy `.env.example` to `.env`. Set `WXT_USE_MOCK=false` and `WXT_API_BASE_URL=http://localhost:8787` for the remote author and moderator checks. Mock builds can edit a region you submitted in that browser.
- Local D1 from the step 08 guide: `pnpm api:migrate:local` and `pnpm api:seed:local`. This step adds no migration. Then `pnpm api:dev`.
- Two local accounts: an author and a moderator. Promote the moderator as in the step 12 guide, then reopen the popup so the stored session picks up the role.

## Validate in Chrome

1. `pnpm build` and load `.output/chrome-mv3` unpacked.
2. Open the popup, set **Translation**, and sign in as the author.
3. Open `https://www.pixiv.net/en/artworks/127177883`. Click **Add region**, draw a box, and confirm the draw layer stays open, eight handles appear, and the original-text form is next to the box.
4. Type some original text. Redraw the box, then drag a corner handle. The form should hide during each drag and return afterwards with the typed text still there.
5. Submit the text. The handles and draw layer should disappear, and the new region should match the last box.
6. Open that region. **Edit** should be present. Click it, move the box, change the text, and click **Save**. The panel should show the new text, and the outline should match the moved box.
7. Click **Edit** again, change the text, and press Escape. The panel should reopen with the saved text and box.
8. Add a translation to that region. Open it again. **Edit** should be gone for the author.
9. Sign in as the moderator. Open the same region. **Edit** should be present. Move or resize the box, save, and confirm the change stays after a reload.
10. Open a region you do not own as a signed-in user who is not a moderator. **Edit** should be absent.
11. Switch the popup to **Disabled**. The overlay should disappear.
12. Optional mock check: `pnpm build:mock`, load `.output/chrome-mv3-mock`, submit a region, and confirm **Edit** appears until you add a translation. `pnpm e2e` also redraws, resizes, and edits a mock region.

## Validate in Firefox

1. `pnpm build:firefox`.
2. Open `about:debugging#/runtime/this-firefox`.
3. Choose **Load Temporary Add-on** and select `.output/firefox-mv2/manifest.json`.
4. Repeat the Chrome checks: the draw layer stays open after the first draw, the form hides during redraw and resize, Submit closes the editor, the author can edit until a translation exists, Escape restores an edit, a moderator can always edit, and Disabled draws nothing.
5. Firefox may warn that the add-on has no extension id, and the production build logs a data-collection warning. Temporary loading should still succeed.

## Pixiv URLs

- Live validation artwork: `https://www.pixiv.net/en/artworks/127177883`.
- Multi-page: any public multi-page artwork, after **Show all**. While editing, a redraw stays on that region's page.
- A page that is not an artwork: `https://www.pixiv.net/en/`.

## Expected results

- Adding a region keeps the draw layer open until Submit. The form hides while the box is redrawn, moved, or resized, and typed text is kept.
- The author sees **Edit** only while the region has no translations. A moderator always sees **Edit**. Other users never see it.
- Saving an edit writes the new text or box and one `edit_region` audit row. Cancel and Escape leave the stored region unchanged.
- Disabled mode draws nothing.

## Known limitations

- The editor has no keyboard nudge or resize. That is a follow-up.
- A region cannot move to another page.
- There is no edit history or diff view for region text.
- Mock cannot sign in as a moderator, so moderator Edit on a region that already has translations is a remote check.
