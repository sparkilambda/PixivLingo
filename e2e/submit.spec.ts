import type { Page } from '@playwright/test';
import {
  expect,
  test,
  readFixture,
  routePixivFixtures,
  setDebugOverlay,
  setMode,
} from './fixtures';

const singleHtml = await readFixture('artwork-single.html');

async function listenForPixivArrowShortcuts(page: Page): Promise<void> {
  await page.evaluate(() => {
    document.addEventListener('keydown', (event) => {
      if (
        event.target instanceof HTMLInputElement ||
        event.target instanceof HTMLTextAreaElement ||
        event.target instanceof HTMLSelectElement
      ) {
        return;
      }
      if (
        event.key === 'ArrowLeft' ||
        event.key === 'ArrowRight' ||
        event.key === 'ArrowUp' ||
        event.key === 'ArrowDown'
      ) {
        document.body.dataset.pixivShortcut = event.key;
      }
    });
  });
}

async function drawOnArtwork(page: Page): Promise<void> {
  const image = page.locator('img[alt="Artwork page 0"]');
  const box = await image.boundingBox();
  if (!box) {
    throw new Error('missing artwork image');
  }

  await page.getByRole('button', { name: 'Add region' }).click();
  await expect(page.getByTestId('draw-layer')).toBeVisible();
  await page.mouse.move(box.x + 40, box.y + 220);
  await page.mouse.down();
  await page.mouse.move(box.x + 180, box.y + 280);
  await page.mouse.up();
}

test('draws a region and submits only the original text', async ({
  context,
  extensionId,
}) => {
  await routePixivFixtures(context, {
    '/en/artworks/111': singleHtml,
  });
  await setDebugOverlay(context, extensionId, true);
  await setMode(context, extensionId, 'Translation');

  const pixiv = await context.newPage();
  await pixiv.goto('https://www.pixiv.net/en/artworks/111');
  await expect(pixiv.locator('[data-region-id="111-r1"]')).toHaveCount(1);

  await drawOnArtwork(pixiv);
  const form = pixiv.getByRole('form', { name: 'Add region' });
  await expect(form).toBeVisible();
  await expect(form.getByLabel('Translation')).toHaveCount(0);
  await listenForPixivArrowShortcuts(pixiv);
  const original = form.getByLabel('Original text');
  await original.click();
  await original.fill('あい');
  await pixiv.keyboard.press('ArrowLeft');
  await pixiv.keyboard.type('う');
  await expect(original).toHaveValue('あうい');
  await pixiv.keyboard.press('ArrowRight');
  await pixiv.keyboard.press('ArrowUp');
  await pixiv.keyboard.press('ArrowDown');
  await expect(form).toBeVisible();
  await expect(pixiv.locator('body')).not.toHaveAttribute(
    'data-pixiv-shortcut',
  );
  await original.fill('さようなら');
  await form.getByRole('button', { name: 'Submit' }).click();

  await expect(pixiv.locator('[data-region-id^="mock-r-"]')).toHaveCount(1);
  await pixiv.locator('[data-region-id^="mock-r-"]').click();
  await expect(
    pixiv.getByRole('dialog', { name: 'Translation details' }),
  ).toContainText('さようなら');
});

test('adds a translation to an existing region in Translation mode', async ({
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
  await listenForPixivArrowShortcuts(pixiv);
  const translation = form.getByLabel('Translation');
  await translation.click();
  await translation.fill('Hi');
  await pixiv.keyboard.press('ArrowLeft');
  await pixiv.keyboard.type('!');
  await expect(translation).toHaveValue('H!i');
  await pixiv.keyboard.press('ArrowRight');
  await pixiv.keyboard.press('ArrowUp');
  await pixiv.keyboard.press('ArrowDown');
  await expect(pixiv.locator('body')).not.toHaveAttribute(
    'data-pixiv-shortcut',
  );
  await translation.fill('Hi there');
  await form.getByRole('button', { name: 'Submit' }).click();

  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText('Hi there');
});

test('adds a translation to an existing region in Study mode', async ({
  context,
  extensionId,
}) => {
  await routePixivFixtures(context, {
    '/en/artworks/111': singleHtml,
  });
  await setMode(context, extensionId, 'Study');

  const pixiv = await context.newPage();
  await pixiv.goto('https://www.pixiv.net/en/artworks/111');
  await expect(pixiv.locator('[data-region-id="111-r1"]')).toHaveCount(1);
  await pixiv.locator('[data-region-id="111-r1"]').click();

  const game = pixiv.getByRole('dialog', { name: 'Word order game' });
  await expect(game).toBeVisible();
  await expect(game).not.toContainText('Olá');
  await game.getByRole('button', { name: 'Add translation' }).click();

  const form = pixiv.getByRole('form', { name: 'Add translation' });
  await form.getByLabel('Translation').fill('Howdy');
  await form.getByRole('button', { name: 'Submit' }).click();
  await expect(form).toHaveCount(0);

  await setMode(context, extensionId, 'Translation');
  await pixiv.reload();
  await pixiv.locator('[data-region-id="111-r1"]').click();
  await expect(
    pixiv.getByRole('dialog', { name: 'Translation details' }),
  ).toContainText('Howdy');
});
