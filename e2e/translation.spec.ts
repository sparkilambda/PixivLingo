import {
  expect,
  test,
  readFixture,
  routePixivFixtures,
  setLanguages,
  setMode,
} from './fixtures';

const singleHtml = await readFixture('artwork-single.html');
const multiHtml = await readFixture('artwork-multi.html');

test('hover shows the default English translation', async ({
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

  await pixiv.locator('[data-region-id="111-r1"]').hover();
  await expect(pixiv.getByRole('tooltip')).toContainText('Hello');
});

test('hover follows the ordered language list', async ({
  context,
  extensionId,
}) => {
  await routePixivFixtures(context, {
    '/en/artworks/111': singleHtml,
  });
  await setLanguages(context, extensionId, ['pt', 'es']);
  await setMode(context, extensionId, 'Translation');

  const pixiv = await context.newPage();
  await pixiv.goto('https://www.pixiv.net/en/artworks/111');
  await expect(pixiv.locator('[data-region-id="111-r1"]')).toHaveCount(1);

  await pixiv.locator('[data-region-id="111-r1"]').hover();
  await expect(pixiv.getByRole('tooltip')).toContainText('Olá');
});

test('hover shows the original when no listed language is available', async ({
  context,
  extensionId,
}) => {
  await routePixivFixtures(context, {
    '/en/artworks/333': multiHtml,
  });
  await setLanguages(context, extensionId, ['en']);
  await setMode(context, extensionId, 'Translation');

  const pixiv = await context.newPage();
  await pixiv.goto('https://www.pixiv.net/en/artworks/333');
  await pixiv.getByRole('button', { name: 'Show all' }).click();
  await pixiv.locator('img[alt="Artwork page 2"]').scrollIntoViewIfNeeded();
  const region = pixiv.locator('[data-region-id="333-r3"]');
  await expect(region).toBeVisible();
  await region.hover();
  const tooltip = pixiv.getByRole('tooltip');
  await expect(tooltip).toContainText('Translation unavailable');
  await expect(tooltip).toContainText('ありがとう');
});

test('click lists other translations and keeps a vote after reload', async ({
  context,
  extensionId,
}) => {
  await routePixivFixtures(context, {
    '/en/artworks/111': singleHtml,
  });
  await setLanguages(context, extensionId, ['pt', 'es']);
  await setMode(context, extensionId, 'Translation');

  const pixiv = await context.newPage();
  await pixiv.goto('https://www.pixiv.net/en/artworks/111');
  await expect(pixiv.locator('[data-region-id="111-r1"]')).toHaveCount(1);

  await pixiv.locator('[data-region-id="111-r1"]').click();
  const dialog = pixiv.getByRole('dialog', { name: 'Translation details' });
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText('こんにちは');
  await expect(dialog).toContainText('Olá');
  await expect(dialog.locator('.pixiv-lingo-candidate-text')).toHaveText([
    'Olá',
    'Hola',
    'Hello',
  ]);
  await expect(dialog.locator('.pixiv-lingo-language-tag')).toHaveText([
    'Português',
    'Español',
    'English',
  ]);

  const upvote = dialog.locator('.pixiv-lingo-shown').getByRole('button', {
    name: 'Upvote',
  });
  await upvote.click();
  await expect(upvote).toHaveAttribute('aria-pressed', 'true');

  await pixiv.reload();
  await expect(pixiv.locator('[data-region-id="111-r1"]')).toHaveCount(1);
  await pixiv.locator('[data-region-id="111-r1"]').click();
  await expect(
    pixiv
      .getByRole('dialog', { name: 'Translation details' })
      .locator('.pixiv-lingo-shown')
      .getByRole('button', { name: 'Upvote' }),
  ).toHaveAttribute('aria-pressed', 'true');
});

test('click panel paginates extra translations', async ({
  context,
  extensionId,
}) => {
  await routePixivFixtures(context, {
    '/en/artworks/333': multiHtml,
  });
  await setMode(context, extensionId, 'Translation');

  const pixiv = await context.newPage();
  await pixiv.goto('https://www.pixiv.net/en/artworks/333');
  await pixiv.locator('[data-region-id="333-r1"]').click();
  const dialog = pixiv.getByRole('dialog', { name: 'Translation details' });
  await expect(dialog.locator('.pixiv-lingo-candidate-text')).toHaveText([
    'Good morning, the weather is nice today',
    'Morning, nice weather today',
    'Good morning',
  ]);
  await expect(dialog.getByText('Page 1 of 2')).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Previous' })).toBeDisabled();

  await dialog.getByRole('button', { name: 'Next' }).click();
  await expect(dialog.getByText('Page 2 of 2')).toBeVisible();
  await expect(dialog.locator('.pixiv-lingo-candidate-text')).toHaveText([
    'Bom dia, o tempo está bom hoje',
  ]);
  await expect(dialog.getByRole('button', { name: 'Next' })).toBeDisabled();
});

test('click panel flips above a region near the bottom of the viewport', async ({
  context,
  extensionId,
}) => {
  await routePixivFixtures(context, {
    '/en/artworks/333': multiHtml,
  });
  await setMode(context, extensionId, 'Translation');

  const pixiv = await context.newPage();
  await pixiv.setViewportSize({ width: 800, height: 700 });
  await pixiv.goto('https://www.pixiv.net/en/artworks/333');
  await pixiv.addStyleTag({
    content:
      'img[alt="Artwork page 0"] { position: fixed; bottom: 16px; left: 16px; width: 400px; height: 400px; }',
  });
  const region = pixiv.locator('[data-region-id="333-r2"]');
  await expect(region).toBeVisible();
  await expect
    .poll(async () => (await region.boundingBox())?.y ?? 0)
    .toBeGreaterThan(400);
  await region.click();

  const dialog = pixiv.getByRole('dialog', { name: 'Translation details' });
  await expect(dialog).toBeVisible();
  const regionBox = await region.boundingBox();
  const dialogBox = await dialog.boundingBox();
  if (!regionBox || !dialogBox) {
    throw new Error('missing region or panel box');
  }
  expect(dialogBox.y + dialogBox.height).toBeLessThanOrEqual(regionBox.y + 1);
});

test('mock Translation panel does not offer moderator Edit', async ({
  context,
  extensionId,
}) => {
  await routePixivFixtures(context, {
    '/en/artworks/111': singleHtml,
  });
  await setMode(context, extensionId, 'Translation');

  const pixiv = await context.newPage();
  await pixiv.goto('https://www.pixiv.net/en/artworks/111');
  await pixiv.locator('[data-region-id="111-r1"]').click();
  const dialog = pixiv.getByRole('dialog', { name: 'Translation details' });
  await expect(dialog).toBeVisible();
  await expect(
    dialog.getByRole('button', { name: 'Edit', exact: true }),
  ).toHaveCount(0);
});

test('requesting a language switches the counter, then removing it restores the primary language', async ({
  context,
  extensionId,
}) => {
  await routePixivFixtures(context, {
    '/en/artworks/111': singleHtml,
  });
  await setLanguages(context, extensionId, ['en', 'es']);
  await setMode(context, extensionId, 'Translation');

  const pixiv = await context.newPage();
  await pixiv.goto('https://www.pixiv.net/en/artworks/111');
  const request = pixiv.getByRole('button', { name: /Request translation/ });
  await expect(request).toBeVisible();
  await expect(request).toContainText('English');
  await expect(request).toContainText('3');
  await expect(pixiv.locator('pixiv-lingo-request')).toHaveCount(1);
  await expect(
    pixiv.locator('#like-bar > #like + pixiv-lingo-request'),
  ).toHaveCount(1);

  const requestBox = await request.boundingBox();
  const likeBox = await pixiv
    .getByRole('button', { name: 'Like' })
    .boundingBox();
  const bookmarkBox = await pixiv
    .getByRole('button', { name: 'Bookmark' })
    .boundingBox();
  const moreBox = await pixiv
    .getByRole('button', { name: 'More' })
    .boundingBox();
  if (!requestBox || !likeBox || !bookmarkBox || !moreBox) {
    throw new Error('Like-bar controls are missing a bounding box');
  }
  expect(requestBox.x + requestBox.width).toBeLessThanOrEqual(likeBox.x);
  expect(requestBox.x + requestBox.width).toBeLessThanOrEqual(bookmarkBox.x);
  expect(requestBox.x + requestBox.width).toBeLessThanOrEqual(moreBox.x);

  await pixiv.setViewportSize({ width: 800, height: 500 });
  await pixiv.evaluate(() => window.scrollTo(0, 400));
  await expect(
    pixiv.locator('#like-bar > #like + pixiv-lingo-request'),
  ).toHaveCount(1);
  const scrolledRequest = await request.boundingBox();
  const scrolledLike = await pixiv
    .getByRole('button', { name: 'Like' })
    .boundingBox();
  if (!scrolledRequest || !scrolledLike) {
    throw new Error(
      'Like-bar controls are missing a bounding box after scroll',
    );
  }
  expect(scrolledRequest.x + scrolledRequest.width).toBeLessThanOrEqual(
    scrolledLike.x,
  );

  await request.click();
  const form = pixiv.getByRole('form', { name: 'Request translation' });
  await expect(form).toBeVisible();
  await form.getByLabel('Language').selectOption('es');
  await form.getByRole('button', { name: 'Request', exact: true }).click();

  const requested = pixiv.getByRole('button', { name: /Requested/ });
  await expect(requested).toBeVisible();
  await expect(requested).toContainText('Español');
  await expect(requested).toContainText('2');

  await requested.click();
  await pixiv.getByRole('button', { name: 'Remove request' }).click();
  await expect(request).toBeVisible();
  await expect(request).toContainText('English');
  await expect(request).toContainText('3');
});

test('Study mode shows no tooltip on hover', async ({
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

  await pixiv.locator('[data-region-id="111-r1"]').hover();
  await expect(pixiv.getByRole('tooltip')).toHaveCount(0);
});
