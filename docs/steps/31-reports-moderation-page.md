# Step 31: Reports and moderation page

- Branch: `step/31-reports-moderation-page`
- Status: Ready for review

## What changed

- In Translation, a signed-in user can **Report** someone else's translation with a reason (`wrong`, `offensive`, `spam`, or `other`) and an optional note. **Suggest edit** opens the region editor so the user can propose a new original, box, or both. Study still has no report UI.
- A user can have one open report per target. Restricted users cannot report. The limit is 40 reports per user per rolling hour.
- A new unlisted page, `moderation.html`, has **Reports** and **Log** tabs. The popup shows **Moderation** next to **My profile** only for a remote moderator.
- Moderators can dismiss or resolve a report, delete the reported translation, or apply a suggested edit. Each action writes `moderation_actions` rows. Time out, ban, and lift stay on the profile page.
- Each report row previews the artwork page with the current box dashed and, when the box changed, the suggested box solid. See [ADR 0014](../adr/0014-moderation-image-preview.md).
- Migration `0009_reports.sql` adds the `reports` table and rebuilds `moderation_actions`. Migration `0010_report_reasons.sql` drops `machine` as a reason. See the reports addendum in [ADR 0008](../adr/0008-roles-deletion-and-restrictions.md). [PRIVACY.md](../PRIVACY.md) and [STORE.md](../STORE.md) mention the stored reports.

## Prerequisites

- Node 24 and pnpm 12. From the repo root: `pnpm install`.
- Current Chrome or Chromium, and Firefox.
- Copy `.env.example` to `.env`. Set `WXT_USE_MOCK=false` and `WXT_API_BASE_URL=http://localhost:8787` for the remote report and moderation checks.
- Local D1: `pnpm api:migrate:local` and `pnpm api:seed:local`. This step adds migrations `0009` and `0010`. Run `pnpm api:migrate:local` again so D1 gains `reports`, the new audit actions, and the updated reason check. Then `pnpm api:dev`.
- Three local accounts: an author, a reporter, and a moderator. Promote the moderator:

  ```sh
  pnpm exec wrangler d1 execute pixiv-lingo-local --local --config worker/wrangler.toml --command "UPDATE users SET role = 'moderator' WHERE email = 'YOUR_EMAIL';"
  ```

  Reopen the popup after promoting so the stored session picks up the role. A session check from the last 30 seconds is reused, so wait that long or sign out and sign in again.

- Production builds: `pnpm build` (`.output/chrome-mv3`) and `pnpm build:firefox` (`.output/firefox-mv2`).
- Mock review: `pnpm build:mock` (`.output/chrome-mv3-mock`) or `pnpm dev:mock`.

## Validate in Chrome

1. `pnpm build`. Open `chrome://extensions`, enable Developer mode, and choose **Load unpacked**. Select `.output/chrome-mv3`.
2. Open the popup, set **Translation**, and sign in as the reporter.
3. Open `https://www.pixiv.net/en/artworks/127177883`. Click a region that has someone else's translation. **Report** should appear on that candidate. **Suggest edit** should appear in the panel header if you cannot edit the region.
4. Click **Report**. The reason list should be **Wrong translation**, **Offensive**, **Spam**, and **Other**. Choose **Wrong translation**, add a note, and click **Send**. The card should say the report was sent. A second report on the same candidate should say you already have an open report.
5. Click **Suggest edit**. The editor should open with the current box, eight handles, and the original text. Resize the box, change the text, add an optional note, and click **Send suggestion**. The panel should reopen with the saved region unchanged and **Suggestion sent.**
6. Open **Suggest edit** again, change nothing, and confirm **Send suggestion** stays disabled. Escape should restore the region.
7. Sign in as the author of a translation. **Report** should be absent on your own candidate.
8. Sign in as the moderator. The popup should show **Moderation**. **Report** and **Suggest edit** should be absent on the artwork.
9. Click **Moderation**. A tab should open `moderation.html` with **Reports** and **Log**. The translation report should be titled **Translation report**, with labeled Reason, Reporter, Translator, Artwork, Original, Reported translation, Region, and Note. The region-edit report should be titled **Region edit**, with Current original next to Suggested original when the text changed, and the same preview with a dashed current box and a solid suggested box when the box changed.
10. **Dismiss** one report and **Mark as resolved** on another. **Delete translation** on a translation report should remove that candidate. **Apply edit** on a region-edit report should write the suggested text or box.
11. Open the **Log** tab. The actions from the previous step should appear newest first, with actor, action, target, and time.
12. Open `moderation.html` while signed out, or as a non-moderator. The page should ask you to sign in, or say you cannot view it.
13. Switch the popup to **Study**. Open a region. There should be no **Report** or **Suggest edit**.
14. Switch the popup to **Disabled**. The overlay should disappear.
15. Optional mock check: `pnpm build:mock`, load `.output/chrome-mv3-mock`, report a fixture translation and suggest an edit on `https://www.pixiv.net/en/artworks/127177883` or the mock fixture. Open `moderation.html`. The page should say moderation is remote only. `pnpm e2e` covers the mock report form and a suggested edit that resizes the box and changes the text.

## Validate in Firefox

1. `pnpm build:firefox`.
2. Open `about:debugging#/runtime/this-firefox`.
3. Choose **Load Temporary Add-on** and select `.output/firefox-mv2/manifest.json`.
4. Repeat the Chrome checks: report a translation, suggest an edit, open **Moderation** as a moderator, dismiss or apply a report, confirm Study has no report UI, and Disabled draws nothing.
5. Firefox may warn that the add-on has no extension id, and the production build logs a data-collection warning. Temporary loading should still succeed.

## Pixiv URLs

- Live validation artwork: `https://www.pixiv.net/en/artworks/127177883`.
- Multi-page: any public multi-page artwork, after **Show all**.
- A page that is not an artwork: `https://www.pixiv.net/en/`.

## Expected results

- A signed-in reporter can flag another user's translation and suggest a region edit. The stored region does not change until a moderator applies the suggestion.
- Moderators review open reports and the audit log on `moderation.html`. Each report previews the artwork page with the region boxes. The Worker still stores no image bytes.
- Mock builds can send reports locally. The moderation page is remote only.
- Study has no report UI. Disabled mode draws nothing.

## Known limitations

- Reporting a region or its original text, beyond suggesting an edit, is a follow-up.
- Reporting a user is a follow-up.
- There is no history or diff view for original-text changes.
- Automatic client flags are not shown on the moderation page.
- Step 35 will add moderator-only lists of deleted items and restriction history on profiles.
- Mock cannot sign in as a moderator, so the Reports and Log tabs are a remote check.
- A login-only artwork may fail to preview if Pixiv requires a signed-in Pixiv session. The artwork link remains.
