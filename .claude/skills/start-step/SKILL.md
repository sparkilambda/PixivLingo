---
name: start-step
description: >-
  Starts the next PixivLingo roadmap step on its own branch. Use when the user
  says to start a step, begin the next roadmap item, or implement step NN.
---

# Start a roadmap step

Read `docs/ROADMAP.md` and `docs/WORKFLOW.md` before editing.

## Procedure

1. Identify the step. Use the step the user named, otherwise the single row marked **Next**. If none is **Next**, the candidate is the first **Planned** row.
2. Stop if any earlier step is not **Done**, or if that step's pull request is not merged to `main`. Tell the user which step is still **Ready for review**, waiting for the pull request, or waiting to be merged.
3. Stop if the worktree is dirty. Do not stash or discard their changes.
4. From up-to-date `main`, create `step/NN-slug` using the branch name in the roadmap row. Do not commit to `main`.
5. Turn that row's scope bullets into the session todo list. Do not add tasks the row does not list.
6. Implement only that scope. Put extra ideas under **Follow-ups** in `docs/ROADMAP.md`.

## Example

User: "Start step 02."

- Roadmap branch: `step/02-settings-modes`
- Earlier step 01 status must be **Done**
- Todos: popup mode control, preferred-language setting, storage, live content-script reaction, Disabled no-op
- Not in this step: page detection, overlay rectangles, backend
