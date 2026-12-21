# Step 11: Ratings and ranking

- Branch: `step/11-ratings`
- Status: Ready for review

## What changed

- Votes are stored per user per candidate. You can upvote, downvote, change a vote, or clear it. Mock keeps votes in `local:votes`. Remote writes them to D1. See [ADR 0007](../adr/0007-votes-and-ranking.md).
- Candidate order uses the Wilson score lower bound of eligible votes, the same idea as Reddit's "best" sort. The click panel shows `+up −down` and orders by that score after the panel closes.
- Remote voting needs sign-in. You cannot vote on your own translation. A vote from an account younger than 72 hours is stored but does not count. A user may write at most 60 votes in a rolling hour.

## Score

With `n = up + down` and `p = up / n`, and `z = 1.96`:

```text
score = 0                                          when n = 0
score = (p + z²/2n − z·sqrt(p(1−p)/n + z²/4n²))
        / (1 + z²/n)                               otherwise
```

Worked examples:

| Up  | Down | Score (approx.) |
| --- | ---- | --------------- |
| 0   | 0    | 0.00            |
| 1   | 0    | 0.21            |
| 5   | 0    | 0.57            |
| 10  | 0    | 0.72            |
| 40  | 5    | 0.77            |
| 0   | 1    | 0.00            |

A candidate with one upvote cannot outrank one with many good votes. Ties break by fewer downvotes, then candidate id. Unvoted translations score 0, so a new translation ranks above one that was downvoted.

A vote counts only when the voter's account is at least 72 hours old and the voter is not the candidate's author. Counts are computed from the `votes` table on every read.

## Prerequisites

- Node 24 and pnpm 12. From the repo root: `pnpm install`.
- Current Chrome or Chromium, and Firefox.
- Production builds: `pnpm build` (`.output/chrome-mv3`) and `pnpm build:firefox` (`.output/firefox-mv2`).
- Mock review needs no API. For Remote, copy `.env.example` to `.env`, copy `worker/.dev.vars.example` to `worker/.dev.vars`, then run `pnpm api:migrate:local`, `pnpm api:seed:local`, and `pnpm api:dev`. Rebuild after creating `.env`. Apply the migration again after pulling this step so D1 gains the `votes` table.
- A Pixiv account is not required. Public artwork pages are enough.

## Validate in Chrome

1. `pnpm build`. Open `chrome://extensions`, enable Developer mode, and choose **Load unpacked**. Select `.output/chrome-mv3`.
2. Open the popup and set **Translation**. Leave **Data source** on **Mock**.
3. Open `https://www.pixiv.net/en/artworks/127177883`. Click a placeholder region. Each candidate should show the author and `+up −down`, not a raw integer score.
4. Upvote the shown translation. The Up button should stay pressed and the upvote count should rise by one. The list should keep its order while the panel is open.
5. Close the panel, hover, and open it again. Order should follow the new Wilson scores.
6. Change the vote to down, then press Down again to clear it. Reload the artwork and confirm the vote survived each change.
7. Add a translation, open that region, and confirm Up and Down are disabled on your own candidate.
8. Switch to **Study**. Voting should still be absent from the word-order panel.
9. Switch **Data source** to **Remote** with the local API running. Sign out, open a region, and vote. The panel should ask you to sign in from the popup.
10. Sign in with a new account and vote. The button should stay pressed, and the panel should say the vote will count once the account is 3 days old. The public counts should not change yet.
11. Backdate that user so the vote counts:

    ```sh
    pnpm exec wrangler d1 execute pixiv-lingo-local --local --config worker/wrangler.toml --command "UPDATE users SET created_at = '2026-01-01T00:00:00.000Z' WHERE email = 'YOUR_EMAIL';"
    ```

    Close and reopen the panel. The vote should now be included in the counts.

12. Vote on a candidate you submitted while signed in. The buttons should be disabled.
13. Switch the popup to **Disabled**. The overlay should disappear.
14. Optional: `pnpm test` and `pnpm e2e`. Automated tests use local D1 or fixtures. They do not call a deployed Worker or live Pixiv.

## Validate in Firefox

1. `pnpm build:firefox`.
2. Open `about:debugging#/runtime/this-firefox`.
3. Choose **Load Temporary Add-on** and select `.output/firefox-mv2/manifest.json`.
4. Repeat the Chrome checks: vote counts on the panel, change and clear a vote, reload keeps the vote, own candidates cannot be voted, Study has no votes, Remote asks for sign-in, a new account's vote does not count yet, and Disabled draws nothing.
5. Firefox may warn that the add-on has no extension id, and the production build logs a data-collection warning. Temporary loading should still succeed.

## Pixiv URLs

- Live validation artwork: `https://www.pixiv.net/en/artworks/127177883`.
- Same artwork without a language prefix: `https://www.pixiv.net/artworks/127177883`.
- Playwright still uses the saved `111` and `333` fixtures. Those ids are for automated tests, not live Pixiv pages.
- Not an artwork: `https://www.pixiv.net/en/` and `https://www.pixiv.net/en/users/<id>`. The overlay should not appear.

## Expected results

- One vote per user per candidate. Changing or clearing the vote updates the stored value.
- The click panel orders candidates by the Wilson score after a refetch. Hover uses the same score.
- Mock votes stay on this device and survive a reload. Remote votes need sign-in and a migrated local database.
- A young remote account can vote, but the vote does not move the public counts until the account is 72 hours old.
- Disabled still draws nothing and does not fetch.
- `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`, `pnpm build:firefox`, and `pnpm e2e` exit 0.

## Known limitations

- Vote weight does not use voter reputation, IP, or ASN.
- Moderators cannot void votes. Restricting voting is a follow-up.
- Study still does not show vote buttons.
- Fixture boxes for `127177883` are placeholders and will not line up with the real artwork.
- Playwright covers Chromium only, still uses Mock, and still checks that a vote survives reload.
