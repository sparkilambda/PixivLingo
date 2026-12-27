import type { Page } from '@playwright/test';
import {
  expect,
  test,
  readFixture,
  routePixivFixtures,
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

async function drawOnArtwork(
  page: Page,
  offset: { x: number; y: number } = { x: 0, y: 0 },
): Promise<void> {
  const image = page.locator('img[alt="Artwork page 0"]');
  const box = await image.boundingBox();
  if (!box) {
    throw new Error('missing artwork image');
  }

  await page.getByRole('button', { name: 'Add region' }).click();
  await expect(page.getByTestId('draw-layer')).toBeVisible();
  await page.mouse.move(box.x + 40 + offset.x, box.y + 220 + offset.y);
  await page.mouse.down();
  await page.mouse.move(box.x + 180 + offset.x, box.y + 280 + offset.y);
  await page.mouse.up();
}

test('Add region keeps Cancel and Request translation usable', async ({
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

  await pixiv.getByRole('button', { name: 'Add region' }).click();
  await expect(pixiv.getByRole('button', { name: 'Cancel' })).toBeVisible();
  await expect(
    pixiv.getByRole('button', { name: /Request translation/ }),
  ).toBeVisible();
  await pixiv.getByRole('button', { name: 'Cancel' }).click();
  await expect(pixiv.getByRole('button', { name: 'Add region' })).toBeVisible();
});

test('draws a region and submits only the original text', async ({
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
  await original.fill('こん');
  await pixiv.keyboard.press('Enter');
  await pixiv.keyboard.type('にちは');
  await expect(original).toHaveValue('こん\nにちは');
  await form.getByRole('button', { name: 'Submit' }).click();

  await expect(pixiv.locator('[data-region-id^="mock-r-"]')).toHaveCount(1);
  await pixiv.locator('[data-region-id^="mock-r-"]').click();
  const details = pixiv.getByRole('dialog', { name: 'Translation details' });
  const shownOriginal = details.locator('.pixiv-lingo-original');
  await expect(shownOriginal).toHaveCSS('white-space', 'pre-wrap');
  expect(await shownOriginal.evaluate((node) => node.textContent)).toBe(
    'こん\nにちは',
  );
});

test('translation panel widens for a long original', async ({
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

  await drawOnArtwork(pixiv);
  const form = pixiv.getByRole('form', { name: 'Add region' });
  await expect(form).toBeVisible();
  await form.getByLabel('Original text').fill('短い原文');
  await form.getByRole('button', { name: 'Submit' }).click();

  const region = pixiv.locator('[data-region-id^="mock-r-"]');
  await expect(region).toHaveCount(1);
  const firstRegionId = await region.getAttribute('data-region-id');
  if (!firstRegionId) {
    throw new Error('missing first region id');
  }
  await region.click();
  const details = pixiv.getByRole('dialog', { name: 'Translation details' });
  await expect(details).toBeVisible();
  const panelBox = await details.boundingBox();
  const originalBox = await details
    .locator('.pixiv-lingo-original')
    .boundingBox();
  const closeBox = await details
    .getByRole('button', { name: 'Close' })
    .boundingBox();
  if (!panelBox || !originalBox || !closeBox) {
    throw new Error('missing panel geometry');
  }
  expect(panelBox.width).toBeLessThanOrEqual(420);
  expect(Math.abs(closeBox.y - originalBox.y)).toBeLessThan(8);

  await details.getByRole('button', { name: 'Close' }).click();
  await drawOnArtwork(pixiv, { x: 160, y: 0 });
  const longForm = pixiv.getByRole('form', { name: 'Add region' });
  await expect(longForm).toBeVisible();
  await longForm
    .getByLabel('Original text')
    .fill(
      'これはとても長い原文でパネルが広がることを確認するための文章ですこれはとても長い原文でパネルが広がることを確認するための文章ですこれはとても長い原文です',
    );
  await expect(longForm.getByRole('button', { name: 'Submit' })).toBeVisible();
  await longForm.getByRole('button', { name: 'Submit' }).click();
  await expect(pixiv.locator('[data-region-id^="mock-r-"]')).toHaveCount(2);
  const longRegion = pixiv.locator(
    `[data-region-id^="mock-r-"]:not([data-region-id="${firstRegionId}"])`,
  );
  await longRegion.click();
  const longDetails = pixiv.getByRole('dialog', {
    name: 'Translation details',
  });
  await expect(longDetails).toBeVisible();
  const longPanelBox = await longDetails.boundingBox();
  const longOriginalBox = await longDetails
    .locator('.pixiv-lingo-original')
    .boundingBox();
  if (!longPanelBox || !longOriginalBox) {
    throw new Error('missing long panel geometry');
  }
  expect(longPanelBox.width).toBeGreaterThan(280);
  expect(longPanelBox.width).toBeLessThanOrEqual(420);
  expect(longOriginalBox.height).toBeGreaterThan(originalBox.height);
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
  await translation.fill('Hi');
  await pixiv.keyboard.press('Enter');
  await pixiv.keyboard.type('there');
  await expect(translation).toHaveValue('Hi\nthere');
  await form.getByRole('button', { name: 'Submit' }).click();

  await expect(dialog).toBeVisible();
  const shownTranslation = dialog.locator(
    '[data-candidate-id^="mock-c-"] .pixiv-lingo-candidate-text',
  );
  await expect(shownTranslation).toHaveCSS('white-space', 'pre-wrap');
  expect(await shownTranslation.evaluate((node) => node.textContent)).toBe(
    'Hi\nthere',
  );
});

test('deletes your own mock translation from the Translation panel', async ({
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

  const own = dialog.locator('[data-candidate-id^="mock-c-"]');
  await expect(own).toHaveCount(1);
  await expect(own).toContainText('Mine');
  await expect(
    dialog.locator('[data-candidate-id="111-c-en"]').getByRole('button', {
      name: 'Delete',
    }),
  ).toHaveCount(0);

  await own.getByRole('button', { name: 'Delete' }).click();
  await own.getByRole('button', { name: 'Confirm delete' }).click();
  await expect(dialog.locator('[data-candidate-id^="mock-c-"]')).toHaveCount(0);
  await expect(dialog).toContainText('Hello');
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

test('redraws and resizes a new region before submit', async ({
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

  await drawOnArtwork(pixiv);
  const form = pixiv.getByRole('form', { name: 'Add region' });
  await expect(form).toBeVisible();
  await expect(pixiv.getByTestId('handle-se')).toBeVisible();
  await form.getByLabel('Original text').fill('あい');

  const image = pixiv.locator('img[alt="Artwork page 0"]');
  const box = await image.boundingBox();
  if (!box) {
    throw new Error('missing artwork image');
  }

  await pixiv.mouse.move(box.x + 50, box.y + 230);
  await pixiv.mouse.down();
  await expect(form).toBeHidden();
  await pixiv.mouse.move(box.x + 190, box.y + 300);
  await pixiv.mouse.up();
  await expect(form).toBeVisible();
  await expect(form.getByLabel('Original text')).toHaveValue('あい');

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
  await expect(form).toBeHidden();
  await pixiv.mouse.move(
    handleBox.x + handleBox.width / 2 + 20,
    handleBox.y + handleBox.height / 2 + 16,
  );
  await pixiv.mouse.up();
  await expect(form).toBeVisible();

  const editorBox = await pixiv.getByTestId('editor-box').boundingBox();
  await form.getByRole('button', { name: 'Submit' }).click();
  await expect(pixiv.getByTestId('handle-se')).toHaveCount(0);
  const region = pixiv.locator('[data-region-id^="mock-r-"]');
  await expect(region).toHaveCount(1);
  const regionBox = await region.boundingBox();
  if (!editorBox || !regionBox) {
    throw new Error('missing region geometry');
  }
  expect(Math.abs(regionBox.x - editorBox.x)).toBeLessThan(3);
  expect(Math.abs(regionBox.width - editorBox.width)).toBeLessThan(3);
});

test('edits an own mock region and restores it on Escape', async ({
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

  await drawOnArtwork(pixiv);
  const createForm = pixiv.getByRole('form', { name: 'Add region' });
  await createForm.getByLabel('Original text').fill('自分');
  await createForm.getByRole('button', { name: 'Submit' }).click();

  const region = pixiv.locator('[data-region-id^="mock-r-"]');
  await expect(region).toHaveCount(1);
  const before = await region.boundingBox();
  await region.click();
  const details = pixiv.getByRole('dialog', { name: 'Translation details' });
  await details.getByRole('button', { name: 'Edit', exact: true }).click();

  const editForm = pixiv.getByRole('form', { name: 'Edit region' });
  await expect(editForm).toBeVisible();
  await expect(editForm.getByLabel('Original text')).toHaveValue('自分');
  const editorBox = pixiv.getByTestId('editor-box');
  const start = await editorBox.boundingBox();
  if (!start) {
    throw new Error('missing editor box');
  }
  await pixiv.mouse.move(start.x + start.width / 2, start.y + start.height / 2);
  await pixiv.mouse.down();
  await pixiv.mouse.move(
    start.x + start.width / 2 + 18,
    start.y + start.height / 2 + 12,
  );
  await pixiv.mouse.up();
  await editForm.getByLabel('Original text').fill('直した');
  await editForm.getByRole('button', { name: 'Save' }).click();

  await expect(details).toBeVisible();
  await expect(details.locator('.pixiv-lingo-original')).toHaveText('直した');
  const after = await region.boundingBox();
  if (!before || !after) {
    throw new Error('missing region geometry');
  }
  expect(after.x).toBeGreaterThan(before.x + 8);

  await details.getByRole('button', { name: 'Edit', exact: true }).click();
  const cancelForm = pixiv.getByRole('form', { name: 'Edit region' });
  await cancelForm.getByLabel('Original text').fill('やめる');
  await pixiv.keyboard.press('Escape');
  await expect(details).toBeVisible();
  await expect(details.locator('.pixiv-lingo-original')).toHaveText('直した');
});

test('Study Show answer keeps line breaks in a submitted translation', async ({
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

  await drawOnArtwork(pixiv);
  const regionForm = pixiv.getByRole('form', { name: 'Add region' });
  await regionForm.getByLabel('Original text').fill('さようなら');
  await regionForm.getByRole('button', { name: 'Submit' }).click();
  const added = pixiv.locator('[data-region-id^="mock-r-"]');
  await expect(added).toHaveCount(1);
  await added.click();

  const details = pixiv.getByRole('dialog', { name: 'Translation details' });
  await details.getByRole('button', { name: 'Add translation' }).click();
  const translationForm = pixiv.getByRole('form', { name: 'Add translation' });
  await translationForm.getByLabel('Translation').fill('Hi\nthere');
  await translationForm.getByRole('button', { name: 'Submit' }).click();

  await setMode(context, extensionId, 'Study');
  await pixiv.reload();
  await pixiv.locator('[data-region-id^="mock-r-"]').click();
  const game = pixiv.getByRole('dialog', { name: 'Word order game' });
  await game
    .getByLabel('Word bank')
    .getByRole('button', { name: 'Hi', exact: true })
    .click();
  await game.getByRole('button', { name: 'Check' }).click();
  await game.getByRole('button', { name: 'Show answer' }).click();

  const answer = game.locator('.pixiv-lingo-study-answer');
  await expect(answer).toHaveCSS('white-space', 'pre-wrap');
  expect(await answer.evaluate((node) => node.textContent)).toBe('Hi\nthere');
});
