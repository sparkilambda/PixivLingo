# ADR 0008: Roles, deletion, and restrictions

- Status: Proposed
- Date: 2026-12-21

## Context

Step 12 lets authors remove their own submissions and lets moderators remove any region or translation and stop a user from submitting. [ADR 0006](0006-submissions-and-moderation-flags.md) stored client flags for a later review step and left deletion and restrictions for this one. [ADR 0007](0007-votes-and-ranking.md) left vote restrictions as a follow-up. There is no UI for promoting a moderator. This record covers the role column, soft deletion, the audit log, submit restrictions, and how Mock behaves. It adds no new host permission, dependency, or auth vendor.

## Decision

- Add `users.role` as `user` (the default) or `moderator`. There is no promote UI. An operator runs `wrangler d1 execute` to set a role. `GET /v1/auth/session` and the verify payload include the user's id and role. `requireModerator` rejects anyone whose role is not `moderator`.
- Soft-delete regions and candidates with `deleted_at` and `deleted_by`. Reads, ranking, and votes ignore deleted rows. Deleting a region hides all of its candidates without stamping those candidates. Seeded regions keep a null `author_id`, so only a moderator can delete them.
- Record every delete, timeout, ban, and lift in `moderation_actions` with the actor, the action, the target, and the time. Authors deleting their own items are logged too.
- Add authenticated JSON routes:
  - `DELETE /v1/candidates/:candidateId` lets the author delete their own candidate and lets a moderator delete any candidate. Anyone else gets `403 forbidden`. An unknown or already-deleted candidate returns 404. The response is 204.
  - `DELETE /v1/regions/:regionId` lets a moderator delete any region. The author can delete their own region only while it has no undeleted candidates from anyone. Otherwise the Worker returns `409 region_has_translations`. The response is 204.
  - `PUT /v1/users/:userId/restriction` with `{ kind: 'timeout_1d' | 'timeout_7d' | 'ban' }` times out or bans a user. The response is `200 { until }`, where `until` is an ISO time or `"permanent"`.
  - `DELETE /v1/users/:userId/restriction` lifts any restriction. The response is 204.
- Restriction routes are moderator-only. Restricting yourself or another moderator returns `403 cannot_restrict`. Unknown users return 404. A user has at most one active restriction: a time-out clears a ban, and a ban clears a time-out. A time-out whose end has passed is treated as no restriction.
- A timed-out or banned user can still read, vote, and delete their own items. Region and translation submits return `403 { error: 'restricted', until }`. The submit form shows that end time, or that the restriction is permanent.
- Reads return `authorId` on regions. A moderator's translation read also returns `authorRestriction: { until } | null` on each candidate, so the panel can show **Lift** only while a restriction is active.
- `TranslationProvider` gains `deleteRegion`, `deleteCandidate`, and `restrictUser`. Mock can delete items in `local:mockSubmissions`, which it treats as the local user's own (`authorId` `you`). Fixture items cannot be deleted. Moderator actions are remote only; Mock `restrictUser` returns `unsupported`.

## Options

| Option                                         | Why it might fit                                                               | Why it might not                                                            |
| ---------------------------------------------- | ------------------------------------------------------------------------------ | --------------------------------------------------------------------------- |
| Soft delete with `deleted_at` and `deleted_by` | A mistaken delete can be restored later, and the audit log still has a target. | Reads must filter deleted rows. Hard-delete stays a follow-up.              |
| Hard-delete on the first request               | Simpler reads.                                                                 | A mistaken delete cannot be undone, and votes would need cascading cleanup. |
| Role column on `users`                         | One value the session can return, and no extra table for two roles.            | Promoting a moderator is a SQL command until a later UI exists.             |
| Separate moderator table                       | A user could hold several roles.                                               | Extra schema for two values the step does not need.                         |
| One active restriction per user                | The submit check and the Lift button stay simple.                              | A moderator cannot stack a time-out on top of a ban; they lift first.       |
| Restrict voting as well as submitting          | Stops a banned user from influencing rank.                                     | The roadmap leaves vote restrictions as a follow-up.                        |

## Consequences

- D1 gains one migration. Apply `pnpm api:migrate:local` again after pulling this step.
- Remote delete and restrict need a signed-in session. Mock delete does not. Mock cannot time out or ban anyone.
- The stored session gains `role`. An older stored session without a role is treated as `user` until the popup refreshes it.
- The Translation panel shows **Delete** when allowed, and moderator time-out, ban, and lift controls. Study has no delete or moderator actions.
- A moderation queue, restoring deleted rows, and a promote UI stay follow-ups.

## Alternatives rejected

- Hard-delete was rejected because a mistaken delete would be permanent and the audit log would lose its target.
- A separate moderator table was rejected because two roles fit in one column.
- Stacking a time-out and a ban was rejected because one active restriction is enough for the submit check and the Lift button.
- Restricting voting in this step was rejected because the roadmap leaves that as a follow-up.
- Letting Mock time out or ban users was rejected because moderator actions are remote only.

## Addendum (2026-12-22)

Step 21 adds an unlisted extension page, `profile.html`. `GET /v1/users/:id/profile` requires a signed-in caller. The handler returns `403 forbidden` unless the caller is that user or a moderator, and it checks that rule before looking the user up, so a regular user cannot probe for ids. An unknown id requested by a moderator returns 404. The response has the username, role, join date, counts of undeleted regions and translations, the current restriction, and up to 20 recent activity items that link to artworks. It does not include the email address. Soft-deleted rows, and translations whose region is deleted, are omitted.

Time out, ban, and lift move from the Translation panel to the profile. The profile shows the current restriction. Moderator controls appear only when the viewer is a moderator, the profile is not their own, and the target is not a moderator. Translation reads no longer return `authorRestriction`. For a moderator, the author name on a candidate opens that user's profile. Study still has no delete or moderator actions.

`getProfile` and `restrictUser` messages are accepted only from extension pages. The profile page opens in a tab, so the sender check uses the extension URL and does not require `sender.tab` to be undefined. Mock builds serve a profile for the local user `you` from `local:mockSubmissions`. Mock `restrictUser` still returns `unsupported`.

## Addendum (2026-12-26)

Step 30 lets a region author edit that region's original text, placement, and size until the region has a non-deleted translation from anyone. After that, only a moderator can edit. `PATCH /v1/regions/:id` replaces `PUT /v1/regions/:id/original`. The body is `{ original?, box? }`, and at least one field is required. The author rule uses the same conditional `UPDATE ... AND NOT EXISTS` pattern as author delete. A blocked author edit returns `409 region_has_translations`. Anyone who is neither the author nor a moderator gets `403 forbidden`. Each successful edit writes one `edit_region` row to `moderation_actions`, including author edits. No new migration is required, because `edit_region` already covers a text or box change.

## Addendum (2026-12-26, reports)

Step 31 lets a signed-in user flag a translation or suggest a region edit. A translation report needs a reason (`wrong`, `offensive`, `spam`, or `other`). The note is optional, up to 500 characters, and required for `other`. A region-edit suggestion can change the original text, the box, or both, using the same validation as `PATCH /v1/regions/:id`. An unchanged suggestion returns `400 invalid`. A user cannot report their own candidate. Moderators and anyone who can edit the region directly cannot suggest an edit.

`POST /v1/reports` requires a signed-in user. A second open report on the same target returns `409 already_reported`. Restricted users get `403 restricted`. The limit is 40 reports per user per rolling hour, counted from the `reports` table. Over the limit returns `429 rate_limited`. A missing or deleted target returns 404.

Migration `0009_reports.sql` creates `reports` and rebuilds `moderation_actions` so the CHECK constraint accepts `dismiss_report`, `resolve_report`, and `apply_report`, plus target type `report`. Migration `0010_report_reasons.sql` drops `machine` from the reason CHECK. Moderators list open reports with `GET /v1/reports` and the audit log with `GET /v1/moderation/actions`. Both are cursor-paginated, 20 rows a page. Anyone who is not a moderator gets `403`.

`POST /v1/reports/:id/resolution` takes `{ action: 'resolve' | 'dismiss' | 'apply' | 'delete_target' }`. Dismiss and resolve close any open report. Apply writes the suggested text, box, or both through the same moderator edit path as `PATCH /v1/regions/:id`. Delete target soft-deletes the candidate and resolves every open report on it. Each action is one `DB.batch` and writes the matching `moderation_actions` rows. A report that is already closed returns `409 report_closed`.

The unlisted `moderation.html` page has **Reports** and **Log** tabs. Each report row previews the artwork page with the region boxes, as recorded in [ADR 0014](0014-moderation-image-preview.md). The popup shows **Moderation** next to **My profile** only when `canModerate` is true. `listReports`, `resolveReport`, and `listModerationLog` are accepted only from extension pages. `createReport` stays allowed from the content script, like `deleteCandidate`. Mock stores created reports in `local:mockReports` so the panel form can be reviewed. Mock `listReports`, `resolveReport`, and `listModerationLog` return `unsupported`. Time out, ban, and lift stay on the profile page.

## Addendum (2026-12-27)

Step 35 makes profiles visible within the owner's privacy settings. New and existing users default to `profile_visibility` `private` and `hide_activity` off. The owner and any moderator always see the full profile. Anyone else, including a signed-out visitor, gets `403 profile_private` for a private profile. A public profile shows the name, join date, counts, bio, and links. If `hide_activity` is on, activity and translated works are omitted. `GET /v1/users/:id/profile` and `GET /v1/users/:id/works` are optional-auth. An unknown id returns 404 for everyone, because author ids are already public on translation candidates.

The owner can set a plain-text bio of at most 300 characters and 5 lines. The bio is rendered as text and is never turned into links. Text that looks like a URL is rejected. Links are one ordered list of at most 20. There is no platform picker. `normalizeProfileLink` rebuilds a known platform URL from a fixed `https` template and drops tracking parameters. Any other host is a custom website and must be `https`, with no credentials, IP host, punycode, shortener, or lookalike brand host. Those checks lower scam risk. They cannot guarantee that a site is safe. Mastodon stays a custom website, shown by hostname. Duplicate URLs after normalization are rejected. Bio and link edits are limited to 10 per user per rolling hour. A restricted user can still change privacy settings, but not the bio or links.

In Translation, every viewer, including a signed-out one, can open a candidate author's profile. Study still has no profile links. Shareable profile links are out of scope.

Moderators still see every profile in full, including deleted contributions and restriction history. `DELETE /v1/users/:id/about` clears that user's bio and links and writes a `clear_profile` row. A moderator cannot clear their own profile or another moderator's. Migration `0014_public_profiles.sql` adds the profile columns, `user_links`, and `profile_changes`, and rebuilds `moderation_actions` so the CHECK constraint accepts `clear_profile`.

`updateProfile`, `listProfileWorks`, and `clearProfile` are accepted only from extension pages. Mock stores the local user's bio, links, and privacy settings in `local:mockProfile`. Fixture authors return `profile_private`. Mock `clearProfile` returns `unsupported`.
