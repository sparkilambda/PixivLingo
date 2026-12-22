import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test } from './fixtures';

const fixtureHtml = await readFile(
  path.resolve(
    path.dirname(fileURLToPath(import.meta.url)),
    'fixtures/pixiv-blank.html',
  ),
  'utf8',
);

test('mode changes update the marker on an open Pixiv tab', async ({
  context,
  extensionId,
}) => {
  await context.route('https://www.pixiv.net/**', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'text/html',
      body: fixtureHtml,
    });
  });

  const pixiv = await context.newPage();
  await pixiv.goto('https://www.pixiv.net/en/');
  await expect(pixiv.locator('html')).toHaveAttribute(
    'data-pixiv-lingo-mode',
    'translation',
  );

  const popup = await context.newPage();
  await popup.goto(`chrome-extension://${extensionId}/popup.html`);
  await popup.getByRole('radio', { name: 'Study' }).check();
  await expect(pixiv.locator('html')).toHaveAttribute(
    'data-pixiv-lingo-mode',
    'study',
  );

  await popup.getByRole('radio', { name: 'Translation' }).check();
  await expect(pixiv.locator('html')).toHaveAttribute(
    'data-pixiv-lingo-mode',
    'translation',
  );

  await popup.getByRole('radio', { name: 'Disabled' }).check();
  await expect(pixiv.locator('html')).not.toHaveAttribute(
    'data-pixiv-lingo-mode',
  );
});
