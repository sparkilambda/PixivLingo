# ADR 0006: Submissions and moderation flags

- Status: Proposed
- Date: 2026-12-20

## Context

Step 10 lets a signed-in user add a region and translations. [ADR 0005](0005-remote-api-and-sessions.md) left writes other than sign-in for later steps and said steps 10–12 can reuse `requireUser`. Mock remains the default data source, so submissions also need a local store that survives a refetch. The roadmap asks the client to send a simple flag the server can use for moderation. Full moderation is a follow-up.

This record covers the write routes, the flag set and how it is stored, and the `local:mockSubmissions` key. It adds no new host permission, dependency, or auth vendor.

## Decision

- Add two authenticated JSON routes:
  - `POST /v1/illusts/:illustId/regions` creates a region. The body is `{ pageIndex, box, original, flags }`. The original text is required. A translation is not accepted on this route. The response is `201 { regionId }`.
  - `POST /v1/illusts/:illustId/regions/:regionId/translations` adds a candidate to an existing region. The body is `{ language, text, flags }`. The response is `201 { candidateId }`. A region that is not on that illust returns 404.
- Both routes call `requireUser`. A missing or invalid session returns 401. Bad input returns `400 invalid_submission`.
- Store `regions.author_id` (nullable for seeded rows), `regions.flags`, and `candidates.flags`. Flags are a JSON array of strings, default `[]`. GET routes do not return flags.
- The client computes flags from a fixed set: `long_text` (any submitted text longer than 300 characters), `no_translation` (a region submitted without a translation), and `duplicate` (a candidate whose normalized text matches an existing candidate in the same language, or a region on the same page with the same normalized original and an overlapping box). The server keeps only known flags and drops the rest.
- Persist Mock submissions in `local:mockSubmissions` as `{ regions, candidates }`. Mock reads merge fixtures with that list. Mock submit does not require sign-in.

## Options

| Option                                          | Why it might fit                                                                     | Why it might not                                                                     |
| ----------------------------------------------- | ------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------ |
| Client-computed flags stored as JSON on the row | Matches the roadmap, keeps the write path small, and leaves review for a later step. | A client can omit a flag. Server-side checks stay a follow-up.                       |
| Server-only moderation at submit time           | Harder to bypass.                                                                    | Needs duplicate search and policy the step does not own.                             |
| A separate flags table                          | Easier to query later.                                                               | Extra schema for three booleans the review UI does not exist yet.                    |
| Keep Mock submissions in worker memory          | No new storage key.                                                                  | A background restart would hide the new region, which breaks the refetch acceptance. |
| Require Remote and sign-in even for Mock        | One submit path.                                                                     | CI, Playwright, and the default data source stay on Mock.                            |

## Consequences

- D1 gains one migration. Seeded fixture rows keep a null `author_id` and empty flags.
- Remote submit needs a stored session token. The content script still talks only to the background worker.
- Mock submissions stay on this device. Switching to Remote does not upload them.
- Flags are stored and not shown. A later moderation step can read them without changing the write contract.

## Alternatives rejected

- Server-only flags were rejected because the roadmap asks the client to send a simple flag.
- A flags table was rejected because a JSON column is enough until a review UI exists.
- In-memory Mock submissions were rejected because a refetch after a worker restart would lose the new region.
- Requiring Remote for every submit was rejected so Mock and Playwright can exercise the overlay without a Worker.

## Addendum (2026-12-22)

Step 20 makes the Worker compute `no_translation` and `long_text` itself, using the 300-character limit from `src/lib/moderation.ts`. A region submit always stores `no_translation`. Either submit stores `long_text` when the trimmed text is longer than 300 characters. Those server flags are merged with the known flags the client sent. `duplicate` is still client-computed. GET routes still do not return flags.

## Addendum (2026-12-26)

Step 30 keeps the same region submit contract, and changes the drawing flow. **Add region** opens a draw layer that stays open after the first box. The box shows eight handles, and the original-text form appears next to it. Redrawing, moving, or resizing hides the form until the gesture ends. Submitting the original text still creates the region with `POST /v1/illusts/:illustId/regions`.
