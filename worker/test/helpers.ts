import { env } from 'cloudflare:workers';
import { isRecord } from '../../src/lib/guards';
import type { Env } from '../src/env';

function isD1Database(value: unknown): value is D1Database {
  return (
    typeof value === 'object' &&
    value !== null &&
    'prepare' in value &&
    typeof value.prepare === 'function'
  );
}

export function getWorkerEnv(): Env {
  if (!isRecord(env) || !isD1Database(env.DB)) {
    throw new Error('missing worker env');
  }
  return { DB: env.DB };
}

export async function readJson(response: Response): Promise<unknown> {
  const value: unknown = await response.json();
  return value;
}

export function readRecord(value: unknown): Record<string, unknown> {
  if (!isRecord(value)) {
    throw new Error('expected an object');
  }
  return value;
}

export function readString(value: unknown): string {
  if (typeof value !== 'string') {
    throw new Error('expected a string');
  }
  return value;
}

export function readRecordList(value: unknown): Record<string, unknown>[] {
  if (!Array.isArray(value)) {
    throw new Error('expected a list');
  }
  return value.map((entry) => readRecord(entry));
}
