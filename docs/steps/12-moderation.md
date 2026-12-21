# Step 12: Moderation

- Branch: `step/12-moderation`
- Status: Ready for review

## What changed

- Authors can delete their own translations. They can delete their own region only while it has no remaining translations. Moderators can delete any region or translation, and can time out or ban a user from submitting. See [ADR 0008](../adr/0008-roles-deletion-and-restrictions.md).
- Deletion is a soft delete. Reads, ranking, and votes ignore deleted rows. `moderation_actions` records who did what.
- The Translation panel shows **Delete** when allowed. Moderators also see **Time out 1 day**, **Time out 7 days**, and **Ban**, or the current restriction with **Lift**. The Study panel shows only your own **Delete** actions. It does not print your translation or anyone else's.
- Mock can delete items you submitted on this device. Moderator actions need Remote and a signed-in moderator.

## Prerequisites

- Node 24 and pnpm 12. From the repo root: `pnpm install`.
- Current Chrome or Chromium, and Firefox.
- Production builds: `pnpm build` (`.output/chrome-mv3`) and `pnpm build:firefox` (`.output/firefox-mv2`).
- Mock review needs no API. For Remote, copy `.env.example` to `.env`, copy `worker/.dev.vars.example` to `worker/.dev.vars`, then run `pnpm api:migrate:local`, `pnpm api:seed:local`, and `pnpm api:dev`. Rebuild after creating `.env`. Apply the migration again after pulling this step so D1 gains roles, soft-delete columns, and `moderation_actions`.
- A Pixiv account is not required. Public artwork pages are enough.
- Remote moderator checks need two signed-in accounts: one author and one moderator.

## Validate in Chrome

1. `pnpm build`. Open `chrome://extensions`, enable Developer mode, and choose **Load unpacked**. Select `.output/chrome-mv3`.
2. Open the popup and set **Translation**. Leave **Data source** on **Mock**.
3. Open `https://www.pixiv.net/en/artworks/127177883`. Click a fixture region. Fixture candidates should not show **Delete**.
4. Add a translation, open that region, and confirm your candidate shows **Delete**. Click **Delete**, then **Confirm delete**. The candidate should disappear. Fixture translations should remain.
5. Draw a region with only the original. Open it. **Delete** should appear on the region. Confirm delete. The region should disappear.
6. Draw another region and add a translation to it. Open it. Region **Delete** should be absent while that translation exists. Delete the translation, open the region again, and confirm region **Delete** appears.
7. Switch to **Study**. Add a translation, open the region, and confirm **Delete** appears for your own translation without showing the sentence. Other translations should stay hidden. Moderator **Ban** should not appear.
8. Switch **Data source** to **Remote** with the local API running. Sign in as the author, submit a region and a translation, and confirm **Delete** appears on your own items.
9. Sign in as a second user. Promote that user locally:

   ```sh
   pnpm exec wrangler d1 execute pixiv-lingo-local --local --config worker/wrangler.toml --command "UPDATE users SET role = 'moderator' WHERE email = 'YOUR_EMAIL';"
   ```

   For staging or production, add `--remote --env <name>`. Reopen the popup after promoting so the stored session picks up the new role. The Worker enforces roles either way.

10. As the moderator, open a region that has the author's translation. **Delete** should appear on that candidate and on the region. **Time out 1 day**, **Time out 7 days**, and **Ban** should appear next to the author.
11. Time out the author for 1 day. Sign back in as the author and submit. The form should say you can submit again after a local date and time. Voting should still work.
12. As the moderator, **Ban** the author. The author's submit form should say the account can no longer submit translations. **Lift** should appear next to **Banned**. Lift the ban and confirm the author can submit again.
13. As the moderator, delete a region that still has translations. The region and its translations should disappear from the overlay.
14. Switch the popup to **Disabled**. The overlay should disappear.
15. Optional: `pnpm test` and `pnpm e2e`. Automated tests use local D1 or fixtures. They do not call a deployed Worker or live Pixiv.

## Validate in Firefox

1. `pnpm build:firefox`.
2. Open `about:debugging#/runtime/this-firefox`.
3. Choose **Load Temporary Add-on** and select `.output/firefox-mv2/manifest.json`.
4. Repeat the Chrome checks: Mock delete of your own translation and empty region, Study shows only your own **Delete**, Remote author delete, moderator delete and restrict, timed-out and banned submit messages, lift, and Disabled draws nothing.
5. Firefox may warn that the add-on has no extension id, and the production build logs a data-collection warning. Temporary loading should still succeed.

## Pixiv URLs

- Live validation artwork: `https://www.pixiv.net/en/artworks/127177883`.
- Same artwork without a language prefix: `https://www.pixiv.net/artworks/127177883`.
- Playwright still uses the saved `111` and `333` fixtures. Those ids are for automated tests, not live Pixiv pages.
- Not an artwork: `https://www.pixiv.net/en/` and `https://www.pixiv.net/en/users/<id>`. The overlay should not appear.

## Expected results

- An author can delete their own translation. An author can delete their own region only when it has no remaining translations.
- A moderator can delete any candidate or region. Deleting a region hides its translations.
- A timed-out or banned user can still read and vote. Submitting shows the end time, or that the restriction is permanent.
- Mock delete stays on this device. Moderator actions need Remote.
- Disabled still draws nothing and does not fetch.
- `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`, `pnpm build:firefox`, and `pnpm e2e` exit 0.

## Known limitations

- There is no UI for promoting a moderator. Use the `wrangler d1 execute` command above.
- Soft-deleted rows stay in D1. Restoring them is a follow-up.
- There is no viewer for `moderation_actions`.
- Reopening the popup is how the stored session picks up a new role.
- Restricting voting, appeals, and notifying restricted users stay follow-ups.
- Fixture boxes for `127177883` are placeholders and will not line up with the real artwork.
- Playwright covers Chromium only, still uses Mock, and checks that you can delete your own mock translation.
