# Step 32: Translation requests

- Branch: `step/32-translation-requests`
- Status: Ready for review

## What changed

- In Translation and Study, **Add region** stays at the bottom left. **Request translation** is mounted in Pixiv's Like bar, immediately left of Like, and matches that bar's compact style. It scrolls and sticks with the bar, and hides whenever that bar is hidden. The button shows the request count for one language, with that language in 「」: the signed-in user's request language when they have one, otherwise the primary language from the popup.
- Clicking the button opens a language picker. The user's languages come first. **Request** stores one request per user per artwork. Asking again in another language moves that request. **Remove request** clears it. After a successful request, the counter switches to the selected language.
- A signed-out remote user still sees the count. Clicking the button asks them to sign in from the popup. Mock builds do not require sign-in.
- Restricted users can still request, matching votes. Each user may change a request at most 60 times per rolling hour.
- Migration `0011_translation_requests.sql` adds `translation_requests` and `request_writes`. `GET`, `PUT`, and `DELETE /v1/illusts/:id/request` cover the count and the toggle. Mock stores the local request in `local:mockRequests`. Fixture artwork `111` starts with English 3 and Spanish 1.
- [PRIVACY.md](../PRIVACY.md) and [STORE.md](../STORE.md) mention the stored requests.

## Prerequisites

- Node 24 and pnpm 12. From the repo root: `pnpm install`.
- Current Chrome or Chromium, and Firefox.
- Copy `.env.example` to `.env`. Set `WXT_USE_MOCK=false` and `WXT_API_BASE_URL=http://localhost:8787` for the remote request checks.
- Local D1: `pnpm api:migrate:local` and `pnpm api:seed:local`. This step adds migration `0011`. Run `pnpm api:migrate:local` again so D1 gains `translation_requests` and `request_writes`. Then `pnpm api:dev`.
- One local account for the signed-in checks.
- Production builds: `pnpm build` (`.output/chrome-mv3`) and `pnpm build:firefox` (`.output/firefox-mv2`).
- Mock review: `pnpm build:mock` (`.output/chrome-mv3-mock`) or `pnpm dev:mock`.

## Validate in Chrome

1. `pnpm build`. Open `chrome://extensions`, enable Developer mode, and choose **Load unpacked**. Select `.output/chrome-mv3`.
2. Open the popup, set **Translation**, and leave the language list as English, or put English first.
3. Open `https://www.pixiv.net/en/artworks/127177883`. **Add region** should appear at the bottom left. **Request translation** should sit in the Like bar, immediately left of **Like**, with the English count, a visible gap before **Like**, and match that bar's compact style. Like, bookmark, share, and more should stay fully visible and clickable. Scroll the artwork: **Request translation** should stay locked to the Like bar, with no jump or flicker. Scroll until the Like bar leaves the viewport: **Request translation** should hide with it, and should not stay floating on the artwork. Pixiv's back-to-top button should stay fully visible and clickable. Press **Like**, then reload: **Request translation** should stay immediately left of **Like** and keep the bar's resting text color. On an artwork you have already bookmarked, **Request translation** should stay immediately left of **Like**.
4. While signed out, click **Request translation**. The page should say to sign in from the popup. The form should not open.
5. Sign in from the popup and reload the artwork. Click **Request translation**. A language picker should open, with your languages first. Choose English and click **Request**. The button should read **Requested**, still show English, and the count should go up by one.
6. Open the form again, choose another language such as Spanish, and click **Change request**. The counter should switch to Spanish and show that language's count. English should drop by one.
7. Open the form and click **Remove request**. The counter should return to English.
8. Switch the popup to **Study**. The request control should still appear.
9. Click **Add region**. **Cancel** should stay clickable, and **Request translation** should stay in the Like bar.
10. Switch the popup to **Disabled**. The overlay should disappear.
11. Optional mock check: `pnpm build:mock`, load `.output/chrome-mv3-mock`, and open a fixture artwork such as `https://www.pixiv.net/en/artworks/111`. The English count should start at 3. Requesting Spanish should switch the counter to Spanish 2. `pnpm e2e` covers that mock flow.

## Validate in Firefox

1. `pnpm build:firefox`.
2. Open `about:debugging#/runtime/this-firefox`.
3. Choose **Load Temporary Add-on** and select `.output/firefox-mv2/manifest.json`.
4. Repeat the Chrome checks: signed-out prompt, request a language, move the request, remove it, confirm Study still shows the control, and Disabled draws nothing.
5. Firefox may warn that the add-on has no extension id, and the production build logs a data-collection warning. Temporary loading should still succeed.

## Pixiv URLs

- Live validation artwork: `https://www.pixiv.net/en/artworks/127177883`.
- Multi-page: any public multi-page artwork, after **Show all**.
- A page that is not an artwork: `https://www.pixiv.net/en/`.

## Expected results

- A signed-in user can request one language per artwork, move that request, and clear it. The counter follows the request language, then returns to the primary language.
- Signed-out remote users see the count and are asked to sign in. Mock builds can request without signing in.
- Study shows the same control. Disabled mode draws nothing.
- The Worker stores the user, artwork id, and language. Counts are public.

## Known limitations

- The Browse page sort by request count is step 33.
- Saving the artwork title, artist name, and R-18 status is step 33.
- Notifications about requested artworks are a follow-up.
- An artist requesting a translation of their own work is a follow-up.
- Mock cannot enforce the hourly limit or sign-in. Those are remote checks.
