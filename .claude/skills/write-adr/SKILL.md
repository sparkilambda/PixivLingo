---
name: write-adr
description: >-
  Writes an architecture decision record from the PixivLingo template. Use when
  a change adds a dependency category, a permission, a storage choice, or a
  backend, or when the user asks for an ADR.
---

# Write an ADR

Decisions that need a record: a new dependency category, a host permission, a storage mechanism, or any backend, database, auth, or cloud choice. Copy `docs/adr/0000-template.md` to `docs/adr/NNNN-short-slug.md` using the next free number.

## Rules

- Status starts as **Proposed**. Do not mark **Accepted** yourself.
- Backend, database, auth, and cloud ADRs stay **Proposed** until the user explicitly picks an option. Step 08 is that decision. Do not start step 09 while it is still **Proposed**.
- Record the options you rejected and why. Do not implement the decision in the same breath as proposing it, unless the user already accepted it.
- Link the ADR from the roadmap row that needs it.

## Example

`docs/adr/0001-translation-provider.md`, status **Proposed**, until the user replies with the chosen provider. Then set **Accepted** in a follow-up commit and name the deciding comment or message in **Context**.
