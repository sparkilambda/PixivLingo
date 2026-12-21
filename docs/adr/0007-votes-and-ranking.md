# ADR 0007: Votes and ranking

- Status: Proposed
- Date: 2026-12-21

## Context

Step 11 makes votes stick and change candidate order. [ADR 0003](0003-language-priority-and-votes.md) kept votes in `local:votes` and left ranking on the provider score. [ADR 0005](0005-remote-api-and-sessions.md) left votes out of D1. A raw upvote count is easy to inflate with throwaway accounts. This record covers the votes table, the vote routes, the score function, and which votes count. It adds no new host permission, dependency, or auth vendor.

## Decision

- Store one vote per user per candidate in D1 `votes`. The primary key is `(candidate_id, user_id)`. `value` is `1` or `-1`. A second vote updates the row. Clearing a vote deletes it.
- Add two authenticated JSON routes:
  - `PUT /v1/candidates/:candidateId/vote` with body `{ value: 1 | -1 }` stores or changes the vote. The response is `200 { counted }`.
  - `DELETE /v1/candidates/:candidateId/vote` clears the vote. The response is `204`.
- Both routes call `requireUser`. A missing or invalid session returns 401. An unknown candidate returns 404. Voting on your own candidate returns `403 own_candidate`. More than 60 vote writes in a rolling hour returns `429 rate_limited`.
- Rank with the Wilson score lower bound at 95% (`z = 1.96`) of the upvote share. With `n = up + down` and `p = up / n`, the score is `(p + z²/2n − z·sqrt(p(1−p)/n + z²/4n²)) / (1 + z²/n)`, and `0` when `n = 0`. Ties break by fewer downvotes, then candidate id.
- Count a vote only when the voter's account is at least 72 hours old and the voter is not the candidate's author. Compute eligibility when translations are read. A young account's vote is stored and returned as `counted: false`.
- Drop the stored `candidates.score` column. Reads compute `upvotes`, `downvotes`, and `score` from eligible votes. A signed-in read also returns `myVote`. An invalid token on a read is treated as signed out.
- Mock keeps votes in `local:votes`. Mock has no account-age gate. A vote on a mock submission (`authorId` `you`) is rejected as your own.

## Options

| Option                                      | Why it might fit                                                                                | Why it might not                                                         |
| ------------------------------------------- | ----------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| Wilson lower bound over eligible votes      | A few votes cannot outrank a candidate with many good votes. Same idea as Reddit's "best" sort. | New translations start at 0 until they collect votes.                    |
| Raw `up − down`                             | Simple to explain.                                                                              | A handful of sock-puppet upvotes can push a weak translation to the top. |
| Count every stored vote                     | No age gate.                                                                                    | A new email account can vote immediately, which is cheap for bots.       |
| Delay storing a young account's vote        | The vote would appear only after 72 hours.                                                      | The voter would think the click failed.                                  |
| Keep `candidates.score` as a cached counter | Reads stay a single table scan.                                                                 | A race or a missed update would desync the cache from `votes`.           |

## Consequences

- D1 gains one migration. Apply `pnpm api:migrate:local` again after pulling this step. Seed data inserts backdated voters and vote rows that match the fixture counts.
- CORS allows `PUT` and `DELETE` so the extension can change and clear votes.
- Remote voting needs a signed-in session. Mock voting does not.
- The click panel shows `+up −down` and orders by the Wilson score after the panel closes and translations are fetched again.
- Step 12 moderation still owns deletion and restrictions. Restricting voting stays a follow-up.

## Alternatives rejected

- Raw `up − down` was rejected because a few extra accounts can dominate the order.
- Counting every stored vote was rejected because email sign-in is cheap and the age gate is the main brake on throwaway accounts.
- Delaying the stored vote was rejected because the voter should see the button stay pressed.
- A cached score column was rejected because counts computed from `votes` on read cannot drift.
