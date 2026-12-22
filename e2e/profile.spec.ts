import {
  expect,
  test,
  readFixture,
  routePixivFixtures,
  setMode,
} from './fixtures';

const singleHtml = await readFixture('artwork-single.html');

test('shows the mock profile after a local submission', async ({
  context,
  extensionId,
}) => {
  await routePixivFixtures(context, {
    '/en/artworks/111': singleHtml,
  });
  await setMode(context, extensionId, 'Translation');

  const pixiv = await context.newPage();
  await pixiv.goto('https://www.pixiv.net/en/artworks/111');
  await expect(pixiv.locator('[data-region-id="111-r1"]')).toHaveCount(1);
  await pixiv.locator('[data-region-id="111-r1"]').click();

  const dialog = pixiv.getByRole('dialog', { name: 'Translation details' });
  await dialog.getByRole('button', { name: 'Add translation' }).click();
  const form = pixiv.getByRole('form', { name: 'Add translation' });
  await form.getByLabel('Translation').fill('Mine');
  await form.getByRole('button', { name: 'Submit' }).click();
  await expect(
    dialog.locator(
      '[data-candidate-id^="mock-c-"] .pixiv-lingo-candidate-text',
    ),
  ).toHaveText('Mine');

  const profile = await context.newPage();
  await profile.goto(`chrome-extension://${extensionId}/profile.html?user=you`);
  await expect(profile.getByRole('heading', { name: 'you' })).toBeVisible();
  await expect(profile.getByText('Local mock account')).toBeVisible();
  await expect(profile.getByText('0 regions')).toBeVisible();
  await expect(profile.getByText('1 translation')).toBeVisible();
  await expect(profile.getByText('Mine')).toBeVisible();
  await expect(
    profile.getByRole('link', { name: 'Artwork 111' }),
  ).toHaveAttribute('href', 'https://www.pixiv.net/artworks/111');
});
