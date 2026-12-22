import { mkdirSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import process from 'node:process';
import { seedSql } from './seed-sql.ts';

const root = path.resolve(import.meta.dirname, '../..');
const outDir = path.join(root, 'worker/.wrangler');
const outFile = path.join(outDir, 'seed.sql');

mkdirSync(outDir, { recursive: true });
writeFileSync(outFile, seedSql());

const result = spawnSync(
  'pnpm',
  [
    'exec',
    'wrangler',
    'd1',
    'execute',
    'pixiv-lingo-local',
    '--local',
    '--config',
    'worker/wrangler.toml',
    '--file',
    outFile,
  ],
  { cwd: root, stdio: 'inherit' },
);

process.exit(result.status ?? 1);
