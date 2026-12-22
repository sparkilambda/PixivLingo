import { readdir, readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { FIXTURE_MARKER } from '../src/fixtures/posts.ts';

const root = path.resolve(import.meta.dirname, '..');
const productionDirs = ['.output/chrome-mv3', '.output/firefox-mv2'];
const betaDirs = ['.output/chrome-mv3-beta', '.output/firefox-mv2-beta'];
const mockDirs = ['.output/chrome-mv3-mock', '.output/firefox-mv2-mock'];

async function exists(dir: string): Promise<boolean> {
  try {
    return (await stat(dir)).isDirectory();
  } catch {
    return false;
  }
}

async function filesIn(dir: string): Promise<string[]> {
  const entries = await readdir(dir, { withFileTypes: true });
  const files: string[] = [];
  for (const entry of entries) {
    const next = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await filesIn(next)));
    } else if (entry.isFile()) {
      files.push(next);
    }
  }
  return files;
}

async function containsMarker(dir: string): Promise<string | undefined> {
  for (const file of await filesIn(dir)) {
    const contents = await readFile(file);
    if (contents.includes(FIXTURE_MARKER)) {
      return file;
    }
  }
  return undefined;
}

async function main(): Promise<void> {
  const failures: string[] = [];

  for (const relative of productionDirs) {
    const dir = path.join(root, relative);
    if (!(await exists(dir))) {
      failures.push(`${relative} is missing`);
      continue;
    }

    const hit = await containsMarker(dir);
    if (hit) {
      failures.push(
        `${relative} contains the fixture marker in ${path.relative(root, hit)}`,
      );
    }
  }

  for (const relative of betaDirs) {
    const dir = path.join(root, relative);
    if (!(await exists(dir))) {
      continue;
    }

    const hit = await containsMarker(dir);
    if (hit) {
      failures.push(
        `${relative} contains the fixture marker in ${path.relative(root, hit)}`,
      );
    }
  }

  for (const relative of mockDirs) {
    const dir = path.join(root, relative);
    if (!(await exists(dir))) {
      continue;
    }

    const hit = await containsMarker(dir);
    if (!hit) {
      failures.push(`${relative} is missing the fixture marker`);
    }
  }

  if (failures.length > 0) {
    for (const failure of failures) {
      console.error(failure);
    }
    process.exitCode = 1;
    return;
  }

  console.log('Production and beta bundles contain no fixture marker.');
}

await main();
