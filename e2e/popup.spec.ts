import { expect, test } from './fixtures';

test('built popup shows the PixivLingo heading', async ({
  page,
  extensionId,
}) => {
  await page.goto(`chrome-extension://${extensionId}/popup.html`);
  await expect(page.getByRole('heading', { name: 'PixivLingo' })).toBeVisible();
});
