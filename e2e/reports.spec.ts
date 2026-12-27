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

test('suggests a region edit that resizes the box and changes the text', async ({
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
  await dialog.getByRole('button', { name: 'Suggest edit' }).click();

  const form = pixiv.getByRole('form', { name: 'Suggest an edit' });
  await expect(form).toBeVisible();
  const editorBox = pixiv.getByTestId('editor-box');
  const start = await editorBox.boundingBox();
  if (!start) {
    throw new Error('missing editor box');
  }
  const handle = pixiv.getByTestId('handle-se');
  const handleBox = await handle.boundingBox();
  if (!handleBox) {
    throw new Error('missing resize handle');
  }
  await pixiv.mouse.move(
    handleBox.x + handleBox.width / 2,
    handleBox.y + handleBox.height / 2,
  );
  await pixiv.mouse.down();
  await pixiv.mouse.move(
    handleBox.x + handleBox.width / 2 + 20,
    handleBox.y + handleBox.height / 2 + 16,
  );
  await pixiv.mouse.up();
  await form.getByLabel('Original text').fill('こんばんは');
  await form.getByRole('button', { name: 'Send suggestion' }).click();

  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText('Suggestion sent.');
  await expect(dialog.locator('.pixiv-lingo-original')).toHaveText(
    'こんにちは',
  );
});
