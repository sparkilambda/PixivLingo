import {
  expect,
  test,
  readFixture,
  routePixivFixtures,
  setMode,
} from './fixtures';

const singleHtml = await readFixture('artwork-single.html');
const multiHtml = await readFixture('artwork-multi.html');

test('single-image artwork marks the id and ignores decoy images', async ({
  context,
  extensionId,
}) => {
  await routePixivFixtures(context, {
    '/en/artworks/111': singleHtml,
  });
  await setMode(context, extensionId, 'Study');

  const pixiv = await context.newPage();
  await pixiv.goto('https://www.pixiv.net/en/artworks/111');

  await expect(pixiv.locator('html')).toHaveAttribute(
    'data-pixiv-lingo-illust',
    '111',
  );
  await expect(pixiv.locator('html')).toHaveAttribute(
    'data-pixiv-lingo-pages',
    '1',
  );
});

test('multi-page artwork counts pages revealed by Show all', async ({
  context,
  extensionId,
}) => {
  await routePixivFixtures(context, {
    '/en/artworks/333': multiHtml,
  });
  await setMode(context, extensionId, 'Study');

  const pixiv = await context.newPage();
  await pixiv.goto('https://www.pixiv.net/en/artworks/333');

  await expect(pixiv.locator('html')).toHaveAttribute(
    'data-pixiv-lingo-pages',
    '1',
  );

  await pixiv.getByRole('button', { name: 'Show all' }).click();

  await expect(pixiv.locator('html')).toHaveAttribute(
    'data-pixiv-lingo-pages',
    '3',
  );
});

test('leaving an artwork clears the id and back restores it', async ({
  context,
  extensionId,
}) => {
  await routePixivFixtures(context, {
    '/en/artworks/111': singleHtml,
    '/en/users/1': '<!doctype html><title>User</title><p>User page</p>',
  });
  await setMode(context, extensionId, 'Translation');

  const pixiv = await context.newPage();
  await pixiv.goto('https://www.pixiv.net/en/artworks/111');
  await expect(pixiv.locator('html')).toHaveAttribute(
    'data-pixiv-lingo-illust',
    '111',
  );

  await pixiv.evaluate(() => {
    history.pushState({}, '', '/en/users/1');
  });
  await expect(pixiv.locator('html')).not.toHaveAttribute(
    'data-pixiv-lingo-illust',
  );

  await pixiv.evaluate(() => {
    history.back();
  });
  await expect(pixiv.locator('html')).toHaveAttribute(
    'data-pixiv-lingo-illust',
    '111',
  );
});

test('replaceState to another artwork switches the id', async ({
  context,
  extensionId,
}) => {
  await routePixivFixtures(context, {
    '/en/artworks/111': singleHtml,
  });
  await setMode(context, extensionId, 'Study');

  const pixiv = await context.newPage();
  await pixiv.goto('https://www.pixiv.net/en/artworks/111');
  await expect(pixiv.locator('html')).toHaveAttribute(
    'data-pixiv-lingo-illust',
    '111',
  );

  await pixiv.evaluate(() => {
    history.replaceState({}, '', '/en/artworks/222');
  });
  await expect(pixiv.locator('html')).toHaveAttribute(
    'data-pixiv-lingo-illust',
    '222',
  );
});

test('Disabled mode leaves artwork pages unmarked', async ({
  context,
  extensionId,
}) => {
  await routePixivFixtures(context, {
    '/en/artworks/111': singleHtml,
  });
  await setMode(context, extensionId, 'Disabled');

  const pixiv = await context.newPage();
  await pixiv.goto('https://www.pixiv.net/en/artworks/111');

  await expect(pixiv.locator('html')).not.toHaveAttribute(
    'data-pixiv-lingo-mode',
  );
  await expect(pixiv.locator('html')).not.toHaveAttribute(
    'data-pixiv-lingo-illust',
  );
  await expect(pixiv.locator('html')).not.toHaveAttribute(
    'data-pixiv-lingo-pages',
  );
});
