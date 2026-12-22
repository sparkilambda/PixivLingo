import { applyD1Migrations } from 'cloudflare:test';
import { env } from 'cloudflare:workers';
import type { D1Migration } from '@cloudflare/vitest-plugin';
import { isRecord } from '../../src/lib/guards';
import { getWorkerEnv } from './helpers';

function isMigrationList(value: unknown): value is D1Migration[] {
  return Array.isArray(value);
}

if (!isRecord(env) || !isMigrationList(env.TEST_MIGRATIONS)) {
  throw new Error('missing test migrations');
}

await applyD1Migrations(getWorkerEnv().DB, env.TEST_MIGRATIONS);
