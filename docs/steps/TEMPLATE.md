# Step NN: Title

- Branch: `step/NN-slug`
- Status: Ready for review

## What changed

Short list of user-visible and structural changes. Link the ADR if this step added one.

## Prerequisites

- Browser versions to use.
- Build commands (`pnpm build`, `pnpm build:firefox`) and where the output folders are.
- Accounts, flags, or fixtures the user needs. Write "none" when there are none.

## Validate in Chrome

1. Load the unpacked extension from `.output/chrome-mv3`.
2. Steps the user performs, in order.
3. What confirms the step works.

## Validate in Firefox

1. Open `about:debugging`, load a temporary add-on from `.output/firefox-mv2` (or the Firefox path recorded in step 01).
2. Repeat the Chrome checks that should behave the same.
3. Note any Firefox-only difference.

## Pixiv URLs

Concrete artwork URLs: single image, multi-page, and a page that is not an artwork. Use "Not applicable" only when the step does not touch Pixiv.

## Expected results

What the user should see when the step is correct, including Disabled mode if the step changes the popup or the content script.

## Known limitations

What this step does not do, on purpose, because a later step owns it.
