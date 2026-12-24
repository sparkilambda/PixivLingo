# Step 25: Region edits and panel placement

- Branch: `step/25-region-edits`
- Status: Ready for review

## What changed

- A signed-in moderator can edit a region's original text from the Translation panel. **Edit** opens a textarea with **Save** and **Cancel**. Save stays disabled while the text is empty or unchanged. Escape cancels the edit. Authors and other users do not see **Edit**.
- `PUT /v1/regions/:id/original` accepts `{ original }` from a moderator. Anyone else gets `403 forbidden`. A missing or deleted region gets `404`. Empty or over-long text gets `400`. The Worker writes an `edit_region` row to `moderation_actions`. Migration `0008` rebuilds that table so the action CHECK constraint accepts the new value.
- `TranslationProvider`, Mock, Remote, and the content-script messages gained `editRegion`. Mock updates the in-memory region. Moderator tools stay remote-only, matching delete.
- The Translation panel header holds the original text, then moderator **Edit** and **Delete**, then **Close**. A long original widens the panel up to 420px, then wraps, so Close stays at the top right.
- Tooltips and panels sit below the region when they fit, otherwise above. They align to the region's left edge when they fit, otherwise to the right edge, then clamp to the viewport padding. Study, submit, and hover use the same placement.

## Prerequisites

- Node 24 and pnpm 12. From the repo root: `pnpm install`.
- Current Chrome or Chromium, and Firefox.
- Copy `.env.example` to `.env`. Set `WXT_USE_MOCK=false` and `WXT_API_BASE_URL=http://localhost:8787` for the remote moderator checks. Mock builds cannot act as a moderator.
- Local D1 from the step 08 guide: `pnpm api:migrate:local` and `pnpm api:seed:local`. This step adds migration `0008`. Run `pnpm api:migrate:local` again so the CHECK constraint accepts `edit_region`. Then `pnpm api:dev`.
- Two local accounts: an author and a moderator. Promote the moderator as in the step 12 guide, then reopen the popup so the stored session picks up the role.

## Validate in Chrome

1. `pnpm build` and load `.output/chrome-mv3` unpacked.
2. Open the popup, set **Translation**, and choose **Remote**. Sign in as the author.
3. Open `https://www.pixiv.net/en/artworks/127177883`. Click a region. Confirm **Edit** is absent.
4. Sign in as the moderator. Open a region whose original text is long. The panel should widen to fit that text, then stop at 420px and wrap. **Edit** and **Delete** should sit to the left of **Close**, and **Close** should stay at the top right of the header.
5. Click **Edit**. Change the original text, then click **Cancel**. The previous text should return.
6. Click **Edit** again, change the text, and click **Save**. The panel should show the new original. Reload the page and confirm the new text is still there.
7. Click **Edit**, change the text, and press Escape. The edit should cancel and the panel should stay open.
8. Scroll so a region sits near the bottom of the window, then click it. The details panel should open above the region. Hover a region near the right edge; the tooltip should shift left so it stays on screen.
9. Switch to **Study** and open a region near the bottom of the window. The word-order panel should also flip above the region when it does not fit below.
10. Switch the popup to **Disabled**. The overlay should disappear.
11. Optional mock check: `pnpm build:mock`, load `.output/chrome-mv3-mock`, open the same artwork, and confirm **Edit** is absent. `pnpm e2e` also checks that a panel near the bottom of the viewport opens above the region.

## Validate in Firefox

1. `pnpm build:firefox`.
2. Open `about:debugging#/runtime/this-firefox`.
3. Choose **Load Temporary Add-on** and select `.output/firefox-mv2/manifest.json`.
4. Repeat the Chrome checks: author has no **Edit**, a long original widens the panel, **Edit** and **Delete** stay left of **Close**, Cancel and Escape restore the original, Save persists the new text, panels and tooltips flip or shift to stay on screen, Study uses the same placement, and Disabled draws nothing.
5. Firefox may warn that the add-on has no extension id, and the production build logs a data-collection warning. Temporary loading should still succeed.

## Pixiv URLs

- Live validation artwork: `https://www.pixiv.net/en/artworks/127177883`.
- Multi-page: any public multi-page artwork, after **Show all**.
- A page that is not an artwork: `https://www.pixiv.net/en/`.

## Expected results

- Only a remote moderator sees **Edit**. Saving writes the new original and an `edit_region` audit row. Cancel and Escape leave the stored text unchanged.
- A long original widens the panel up to 420px, then wraps. **Edit** and **Delete** stay left of **Close**, and **Close** stays at the top right.
- A tooltip or panel that does not fit below or to the right of a region opens above or shifts left, then stays inside the viewport padding.
- Disabled mode draws nothing.

## Known limitations

- Authors still cannot edit their own submissions. That stays under Follow-ups.
- There is no edit history or diff view for region text.
- Mock builds cannot sign in as a moderator, so moderator Edit is a remote-only check.
- The landing page is now step 26.
