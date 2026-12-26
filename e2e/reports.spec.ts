import {
  expect,
  test,
  readFixture,
  routePixivFixtures,
  setMode,
} from './fixtures';

const singleHtml = await readFixture('artwork-single.html');

test('reports a fixture translation from the Translation panel', async ({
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
  const candidate = dialog.locator('[data-candidate-id="111-c-en"]');
  await candidate.getByRole('button', { name: 'Report' }).click();
  await candidate.getByLabel('Reason').selectOption('wrong');
  await candidate.getByLabel('Note').fill('Does not match');
  await candidate.getByRole('button', { name: 'Send' }).click();
  await expect(candidate).toContainText('Report sent.');
});
