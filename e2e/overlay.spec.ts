import type { Page } from '@playwright/test';
import {
  expect,
  test,
  readFixture,
  routePixivFixtures,
  setMode,
} from './fixtures';

const singleHtml = await readFixture('artwork-single.html');
const multiHtml = await readFixture('artwork-multi.html');

const REGION_111_R1 = { x: 0.08, y: 0.12, width: 0.42, height: 0.1 };
const ALIGN_TOLERANCE_PX = 1;

type Box = { x: number; y: number; width: number; height: number };

async function boundingBox(page: Page, selector: string): Promise<Box> {
  const box = await page.locator(selector).boundingBox();
  if (!box) {
    throw new Error(`No bounding box for ${selector}`);
  }
  return box;
}

function expectAligned(
  image: Box,
  region: Box,
  normalized: typeof REGION_111_R1,
) {
  expect(
    Math.abs(region.x - (image.x + normalized.x * image.width)),
  ).toBeLessThanOrEqual(ALIGN_TOLERANCE_PX);
  expect(
    Math.abs(region.y - (image.y + normalized.y * image.height)),
  ).toBeLessThanOrEqual(ALIGN_TOLERANCE_PX);
  expect(
    Math.abs(region.width - normalized.width * image.width),
  ).toBeLessThanOrEqual(ALIGN_TOLERANCE_PX);
  expect(
    Math.abs(region.height - normalized.height * image.height),
  ).toBeLessThanOrEqual(ALIGN_TOLERANCE_PX);
}

async function expectRegionAligned(page: Page): Promise<void> {
  const image = await boundingBox(page, 'img[alt="Artwork page 0"]');
  const region = await boundingBox(page, '[data-region-id="111-r1"]');
  expectAligned(image, region, REGION_111_R1);
}

test('single-image artwork draws one aligned region in a shadow root', async ({
  context,
  extensionId,
}) => {
  await routePixivFixtures(context, {
    '/en/artworks/111': singleHtml,
  });
  await setMode(context, extensionId, 'Study');

  const pixiv = await context.newPage();
  await pixiv.goto('https://www.pixiv.net/en/artworks/111');

  await expect(pixiv.locator('pixiv-lingo-overlay')).toHaveCount(1);
  await expect(pixiv.locator('[data-region-id="111-r1"]')).toHaveCount(1);
  await expectRegionAligned(pixiv);
});

test('regions stay aligned after resize and scroll', async ({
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

  await pixiv.setViewportSize({ width: 900, height: 700 });
  await expectRegionAligned(pixiv);

  await pixiv.evaluate(() => {
    document.body.style.minHeight = '3000px';
    window.scrollTo(0, 400);
  });
  await expectRegionAligned(pixiv);
});

test('multi-page artwork draws later pages after Show all', async ({
  context,
  extensionId,
}) => {
  await routePixivFixtures(context, {
    '/en/artworks/333': multiHtml,
  });
  await setMode(context, extensionId, 'Study');

  const pixiv = await context.newPage();
  await pixiv.goto('https://www.pixiv.net/en/artworks/333');

  await expect(pixiv.locator('[data-region-id]')).toHaveCount(2);
  await expect(pixiv.locator('[data-region-id="333-r1"]')).toHaveCount(1);
  await expect(pixiv.locator('[data-region-id="333-r2"]')).toHaveCount(1);

  await pixiv.getByRole('button', { name: 'Show all' }).click();

  await expect(pixiv.locator('[data-region-id]')).toHaveCount(3);
  await expect(pixiv.locator('[data-region-id="333-r3"]')).toHaveCount(1);
});

test('regions draw a visible outline without an id label', async ({
  context,
  extensionId,
}) => {
  await routePixivFixtures(context, {
    '/en/artworks/111': singleHtml,
  });
  await setMode(context, extensionId, 'Study');

  const pixiv = await context.newPage();
  await pixiv.goto('https://www.pixiv.net/en/artworks/111');
  const region = pixiv.locator('[data-region-id="111-r1"]');
  await expect(region).toHaveCount(1);
  await expect(pixiv.getByText('111-r1')).toHaveCount(0);
  await expect(region).toHaveClass(/is-outlined/);
  const outline = await region.evaluate((node) => {
    const style = getComputedStyle(node);
    return { style: style.outlineStyle, width: style.outlineWidth };
  });
  expect(outline.style).not.toBe('none');
  expect(outline.width).toBe('2px');
});

test('Disabled mode draws no overlay', async ({ context, extensionId }) => {
  await routePixivFixtures(context, {
    '/en/artworks/111': singleHtml,
  });
  await setMode(context, extensionId, 'Disabled');

  const pixiv = await context.newPage();
  await pixiv.goto('https://www.pixiv.net/en/artworks/111');

  await expect(pixiv.locator('html')).not.toHaveAttribute(
    'data-pixiv-lingo-mode',
  );
  await expect(pixiv.locator('pixiv-lingo-overlay')).toHaveCount(0);
});
