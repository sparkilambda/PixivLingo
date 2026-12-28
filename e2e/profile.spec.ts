import {
  expect,
  test,
  readFixture,
  routePixivFixtures,
  setMode,
} from './fixtures';

const singleHtml = await readFixture('artwork-single.html');

test('shows the mock profile after a local submission', async ({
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
  await expect(
    dialog.locator(
      '[data-candidate-id^="mock-c-"] .pixiv-lingo-candidate-text',
    ),
  ).toHaveText('Mine');

  const profile = await context.newPage();
  await profile.goto(`chrome-extension://${extensionId}/profile.html?user=you`);
  await expect(profile.getByRole('heading', { name: 'you' })).toBeVisible();
  await expect(profile.getByText('@you')).toBeVisible();
  await profile.getByRole('button', { name: 'Edit profile' }).click();
  await profile.getByLabel('Display name').fill('Reader');
  await profile.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(profile.getByRole('heading', { name: 'Reader' })).toBeVisible();
  await pixiv.reload();
  await expect(pixiv.locator('[data-region-id="111-r1"]')).toHaveCount(1);
  await pixiv.locator('[data-region-id="111-r1"]').click();
  await expect(
    pixiv.locator('[data-candidate-id^="mock-c-"] .pixiv-lingo-candidate-meta'),
  ).toHaveText('Reader');
  await expect(profile.getByText('Local mock account')).toBeVisible();
  await expect(profile.getByText('0 regions')).toBeVisible();
  await expect(profile.getByText('1 translation')).toBeVisible();
  await expect(profile.getByText('Mine')).toBeVisible();
  await expect(
    profile.getByRole('link', { name: 'Artwork 111' }),
  ).toHaveAttribute('href', 'https://www.pixiv.net/artworks/111');
});

test('edits the mock profile and opens a private fixture author', async ({
  context,
  extensionId,
}) => {
  await routePixivFixtures(context, {
    '/en/artworks/111': singleHtml,
  });
  await setMode(context, extensionId, 'Translation');

  const profile = await context.newPage();
  await profile.goto(`chrome-extension://${extensionId}/profile.html?user=you`);
  await expect(
    profile.getByRole('button', { name: 'Edit profile' }),
  ).toBeVisible();
  await profile.getByRole('button', { name: 'Edit profile' }).click();
  await profile.getByLabel('Bio').fill('Draws cats.');
  await profile
    .getByLabel('Add a link')
    .fill('https://twitter.com/Example_1?s=20');
  await profile.getByRole('button', { name: 'Add' }).click();
  await expect(profile.getByText('https://x.com/Example_1')).toBeVisible();
  await profile.getByLabel('Add a link').fill('https://studio.example.com/');
  await profile.getByRole('button', { name: 'Add' }).click();
  await expect(profile.getByText('https://studio.example.com/')).toBeVisible();
  await profile.getByLabel('Public profile').check();
  await profile.getByRole('button', { name: 'Save profile' }).click();
  await expect(profile.getByText('Draws cats.')).toBeVisible();
  await expect(
    profile.getByRole('link', { name: 'X', exact: true }),
  ).toBeVisible();
  await expect(
    profile.getByRole('link', { name: 'studio.example.com' }),
  ).toBeVisible();
  await profile.reload();
  await expect(profile.getByText('Draws cats.')).toBeVisible();
  await expect(
    profile.getByRole('link', { name: 'X', exact: true }),
  ).toHaveAttribute('href', 'https://x.com/Example_1');
  await expect(
    profile.getByRole('link', { name: 'studio.example.com' }),
  ).toHaveAttribute('href', 'https://studio.example.com/');

  const pixiv = await context.newPage();
  await pixiv.goto('https://www.pixiv.net/en/artworks/111');
  await expect(pixiv.locator('[data-region-id="111-r1"]')).toHaveCount(1);
  await pixiv.locator('[data-region-id="111-r1"]').click();
  const dialog = pixiv.getByRole('dialog', { name: 'Translation details' });
  const opened = context.waitForEvent('page');
  await dialog
    .getByRole('button', { name: 'Open profile of author-a' })
    .click();
  const authorProfile = await opened;
  await expect(authorProfile).toHaveURL(/profile\.html\?user=author-a/);
  await expect(
    authorProfile.getByText('This profile is private.'),
  ).toBeVisible();
});
