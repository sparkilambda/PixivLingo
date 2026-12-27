import { expect, test, routePixivFixtures } from './fixtures';

async function stubArtworkPages(
  context: Parameters<typeof routePixivFixtures>[0],
): Promise<void> {
  await context.route(
    'https://www.pixiv.net/ajax/illust/*/pages**',
    async (route) => {
      const illustId = new URL(route.request().url()).pathname.split('/')[3];
      if (!illustId) {
        await route.fulfill({ status: 404, body: 'missing id' });
        return;
      }
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          error: false,
          body: [
            {
              urls: {
                small: `https://i.pximg.net/c/540x540_70/img-master/img/2024/01/15/12/34/56/${illustId}_p0_master1200.jpg`,
                regular: `https://i.pximg.net/img-master/img/2024/01/15/12/34/56/${illustId}_p0_master1200.jpg`,
              },
              width: 600,
              height: 800,
            },
          ],
        }),
      });
    },
  );
}

test('browses mock lists, filters, searches, and loads more', async ({
  context,
  extensionId,
}) => {
  await routePixivFixtures(context, {});
  await stubArtworkPages(context);

  const browse = await context.newPage();
  await browse.goto(`chrome-extension://${extensionId}/browse.html`);
  await expect(browse.getByRole('heading', { name: 'Browse' })).toBeVisible();
  await expect(
    browse.getByRole('link', { name: 'Fixture morning', exact: true }),
  ).toBeVisible();
  await expect(
    browse.getByRole('link', { name: 'Open Fixture morning' }),
  ).toHaveAttribute('href', 'https://www.pixiv.net/en/artworks/111');
  await expect(
    browse.getByRole('link', { name: 'Fixture artist A' }),
  ).toHaveAttribute('href', 'https://www.pixiv.net/en/users/99');
  await expect(browse.getByTestId('r18-placeholder')).toBeVisible();
  await expect(
    browse.getByRole('checkbox', { name: 'Show R-18 thumbnails' }),
  ).toHaveCount(0);

  await browse.getByRole('tab', { name: 'Requested' }).click();
  await expect(browse.getByText('3 requests')).toBeVisible();

  await browse.getByRole('tab', { name: 'Recent translations' }).click();
  await expect(browse.getByText('Hello')).toBeVisible();

  await browse.getByRole('tab', { name: 'Untranslated regions' }).click();
  await browse.getByLabel('Language').selectOption('es');
  await expect(
    browse.getByText('おはよう、今日はいい天気ですね'),
  ).toBeVisible();

  await browse.getByRole('tab', { name: 'Translated', exact: true }).click();
  await browse.getByLabel('Language').selectOption('pt');
  await expect(
    browse.getByRole('link', { name: 'Fixture morning', exact: true }),
  ).toBeVisible();
  await browse.getByLabel('Language').selectOption('en');
  await browse.getByRole('searchbox').fill('Fixture morning');
  await expect(
    browse.getByRole('link', { name: 'Fixture three pages', exact: true }),
  ).toHaveCount(0);
  await expect(
    browse.getByRole('link', { name: 'Fixture morning', exact: true }),
  ).toBeVisible();

  await browse.getByRole('searchbox').fill('');
  await browse.getByRole('button', { name: 'Load more' }).click();
  await expect(
    browse.getByRole('link', { name: 'Fixture browse 1', exact: true }),
  ).toBeVisible();
});
