import { test as base, chromium, type BrowserContext } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const extensionPath = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../.output/chrome-mv3-mock',
);

export const test = base.extend<{
  context: BrowserContext;
  extensionId: string;
}>({
  context: async ({}, use) => {
    const context = await chromium.launchPersistentContext('', {
      channel: 'chromium',
      args: [
        `--disable-extensions-except=${extensionPath}`,
        `--load-extension=${extensionPath}`,
      ],
    });
    await use(context);
    await context.close();
  },
  extensionId: async ({ context }, use) => {
    let [serviceWorker] = context.serviceWorkers();
    if (!serviceWorker) {
      serviceWorker = await context.waitForEvent('serviceworker');
    }
    const extensionId = serviceWorker.url().split('/')[2];
    if (!extensionId) {
      throw new Error(
        'Could not read the extension id from the service worker',
      );
    }
    await use(extensionId);
  },
});

export const expect = test.expect;

const fixturesDir = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  'fixtures',
);

const placeholderSvg =
  '<svg xmlns="http://www.w3.org/2000/svg" width="600" height="800"></svg>';

export async function readFixture(name: string): Promise<string> {
  return readFile(path.join(fixturesDir, name), 'utf8');
}

export async function routePixivFixtures(
  context: BrowserContext,
  pages: Record<string, string>,
): Promise<void> {
  await context.route('https://www.pixiv.net/**', async (route) => {
    const pathname = new URL(route.request().url()).pathname;
    const body = pages[pathname];
    if (!body) {
      await route.fulfill({
        status: 404,
        contentType: 'text/plain',
        body: 'No fixture for this path',
      });
      return;
    }

    await route.fulfill({
      status: 200,
      contentType: 'text/html',
      body,
    });
  });

  await context.route('https://i.pximg.net/**', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'image/svg+xml',
      body: placeholderSvg,
    });
  });
}

export async function setMode(
  context: BrowserContext,
  extensionId: string,
  mode: 'Translation' | 'Study' | 'Disabled',
): Promise<void> {
  const popup = await context.newPage();
  await popup.goto(`chrome-extension://${extensionId}/popup.html`);
  await popup.getByRole('radio', { name: mode }).check();
  await popup.close();
}

const LANGUAGE_LABELS = {
  en: 'English',
  es: 'Español',
  pt: 'Português',
} as const;

const LANGUAGE_QUERIES = {
  en: 'English',
  es: 'Spanish',
  pt: 'Portuguese',
} as const;

export async function setLanguages(
  context: BrowserContext,
  extensionId: string,
  codes: Array<keyof typeof LANGUAGE_LABELS>,
): Promise<void> {
  if (codes.length === 0) {
    throw new Error('At least one language is required');
  }

  const popup = await context.newPage();
  await popup.goto(`chrome-extension://${extensionId}/popup.html`);
  await popup.getByRole('group', { name: 'Languages' }).waitFor();

  for (const code of codes) {
    const remove = popup.getByRole('button', {
      name: `Remove ${LANGUAGE_LABELS[code]}`,
    });
    if ((await remove.count()) > 0) {
      continue;
    }
    const search = popup.getByRole('combobox', { name: 'Add a language' });
    await search.fill(LANGUAGE_QUERIES[code]);
    await popup
      .getByRole('option', { name: new RegExp(LANGUAGE_LABELS[code], 'i') })
      .click();
  }

  for (const code of Object.keys(LANGUAGE_LABELS) as Array<
    keyof typeof LANGUAGE_LABELS
  >) {
    if (codes.includes(code)) {
      continue;
    }
    const remove = popup.getByRole('button', {
      name: `Remove ${LANGUAGE_LABELS[code]}`,
    });
    if ((await remove.count()) > 0 && (await remove.isEnabled())) {
      await remove.click();
    }
  }

  for (let index = 0; index < codes.length; index += 1) {
    const label = LANGUAGE_LABELS[codes[index]!];
    for (let guard = 0; guard < codes.length; guard += 1) {
      const item = popup.locator('ol li').nth(index);
      if ((await item.textContent())?.includes(label)) {
        break;
      }
      await popup
        .getByRole('button', { name: `Drag ${label}` })
        .press('ArrowUp');
    }
  }

  await popup.close();
}
