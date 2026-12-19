import type { BrowserContext } from '@playwright/test';
import {
  expect,
  test,
  readFixture,
  routePixivFixtures,
  setMode,
} from './fixtures';

const multiHtml = await readFixture('artwork-multi.html');

const ANSWER = [
  'Good',
  'morning',
  'the',
  'weather',
  'is',
  'nice',
  'today',
] as const;

async function openStudyGame(context: BrowserContext, extensionId: string) {
  await routePixivFixtures(context, {
    '/en/artworks/333': multiHtml,
  });
  await setMode(context, extensionId, 'Study');

  const pixiv = await context.newPage();
  await pixiv.goto('https://www.pixiv.net/en/artworks/333');
  const region = pixiv.locator('[data-region-id="333-r1"]');
  await expect(region).toHaveCount(1);
  await region.click();
  const dialog = pixiv.getByRole('dialog', { name: 'Word order game' });
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText('おはよう、今日はいい天気ですね');
  return { pixiv, dialog };
}

test('places the translation words in order and checks Correct', async ({
  context,
  extensionId,
}) => {
  const { dialog } = await openStudyGame(context, extensionId);
  const bank = dialog.getByLabel('Word bank');

  for (const word of ANSWER) {
    await bank.getByRole('button', { name: word, exact: true }).click();
  }

  await dialog.getByRole('button', { name: 'Check' }).click();
  await expect(dialog.getByText('Correct', { exact: true })).toBeVisible();
  await expect(dialog.locator('.pixiv-lingo-study-answer')).toHaveText(
    'Good morning, the weather is nice today',
  );
});

test('marks a wrong order and reveals the sentence', async ({
  context,
  extensionId,
}) => {
  const { dialog } = await openStudyGame(context, extensionId);
  const bank = dialog.getByLabel('Word bank');

  await bank.getByRole('button', { name: 'today', exact: true }).click();
  await bank.getByRole('button', { name: 'Good', exact: true }).click();
  await dialog.getByRole('button', { name: 'Check' }).click();

  await expect(dialog.getByText('Not quite', { exact: true })).toBeVisible();
  await dialog.getByRole('button', { name: 'Show answer' }).click();
  await expect(dialog.locator('.pixiv-lingo-study-answer')).toHaveText(
    'Good morning, the weather is nice today',
  );
});

test('Escape closes the word-order game', async ({ context, extensionId }) => {
  const { pixiv, dialog } = await openStudyGame(context, extensionId);

  await pixiv.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
});
