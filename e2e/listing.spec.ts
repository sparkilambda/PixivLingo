import {
  expect,
  test,
  readFixture,
  routePixivFixtures,
  setLanguages,
  setMode,
} from './fixtures';

const listingHtml = await readFixture('listing-search.html');
const artworkHtml = await readFixture('artwork-single.html');

function pills(page: import('@playwright/test').Page, illustId: string) {
  return page.locator(
    `pixiv-lingo-tag[data-illust-id="${illustId}"] .pixiv-lingo-listing-tag`,
  );
}

test('listing thumbnails show one pill per preferred language', async ({
  context,
  extensionId,
}) => {
  await routePixivFixtures(context, {
    '/en/tags/fixture/artworks': listingHtml,
  });
  await setLanguages(context, extensionId, ['en', 'es', 'pt']);

  const pixiv = await context.newPage();
  await pixiv.goto('https://www.pixiv.net/en/tags/fixture/artworks');

  await expect(pills(pixiv, '111')).toHaveText(['EN', 'ES', 'PT']);
  await expect(pills(pixiv, '111').first()).toHaveCSS(
    'color',
    'rgb(245, 245, 245)',
  );
  await expect(pills(pixiv, '111').first()).toHaveCSS(
    'background-color',
    'rgb(67, 56, 202)',
  );
  await expect(pills(pixiv, '111').first()).toHaveCSS('height', '16px');
  await expect(pills(pixiv, '111').first()).toHaveCSS('padding-left', '6px');
  await expect(pills(pixiv, '111').first()).toHaveCSS('padding-right', '6px');
  await expect(pills(pixiv, '111').first()).toHaveCSS('line-height', '16px');
  await expect(pills(pixiv, '333')).toHaveText(['EN', 'PT']);
  await expect(
    pixiv.locator('pixiv-lingo-tag[data-illust-id="222"]'),
  ).toHaveCount(0);
  await expect(
    pixiv
      .locator('a[href="/en/artworks/111"]')
      .nth(1)
      .locator('pixiv-lingo-tag'),
  ).toHaveCount(0);
});

test('listing tags follow the preferred language list', async ({
  context,
  extensionId,
}) => {
  await routePixivFixtures(context, {
    '/en/tags/fixture/artworks': listingHtml,
  });
  await setLanguages(context, extensionId, ['es']);

  const pixiv = await context.newPage();
  await pixiv.goto('https://www.pixiv.net/en/tags/fixture/artworks');

  await expect(pills(pixiv, '111')).toHaveText(['ES']);
  await expect(
    pixiv.locator('pixiv-lingo-tag[data-illust-id="333"]'),
  ).toHaveCount(0);
});

test('listing tags appear on cards revealed by Load more', async ({
  context,
}) => {
  await routePixivFixtures(context, {
    '/en/tags/fixture/artworks': listingHtml,
  });

  const pixiv = await context.newPage();
  await pixiv.goto('https://www.pixiv.net/en/tags/fixture/artworks');
  await expect(pills(pixiv, '111')).toHaveText(['EN']);

  await pixiv.getByRole('button', { name: 'Load more' }).click();
  await expect(pills(pixiv, '1000')).toHaveText(['EN']);
});

test('Disabled mode removes listing tags', async ({ context, extensionId }) => {
  await routePixivFixtures(context, {
    '/en/tags/fixture/artworks': listingHtml,
  });

  const pixiv = await context.newPage();
  await pixiv.goto('https://www.pixiv.net/en/tags/fixture/artworks');
  await expect(pills(pixiv, '111')).toHaveText(['EN']);

  await setMode(context, extensionId, 'Disabled');
  await expect(pixiv.locator('pixiv-lingo-tag')).toHaveCount(0);
});

test('related works on an artwork page are tagged', async ({
  context,
  extensionId,
}) => {
  await routePixivFixtures(context, {
    '/en/artworks/111': artworkHtml,
  });
  await setMode(context, extensionId, 'Study');

  const pixiv = await context.newPage();
  await pixiv.goto('https://www.pixiv.net/en/artworks/111');

  await expect(pills(pixiv, '333')).toHaveText(['EN']);
  await expect(pixiv.locator('#viewer pixiv-lingo-tag')).toHaveCount(0);
});
