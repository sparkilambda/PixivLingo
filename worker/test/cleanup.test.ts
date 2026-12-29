import { beforeEach, describe, expect, it } from 'vitest';
import { cleanupExpired } from '../src/cleanup';
import { getWorkerEnv } from './helpers';

const workerEnv = getWorkerEnv();

describe('scheduled cleanup', () => {
  beforeEach(async () => {
    await workerEnv.DB.batch([
      workerEnv.DB.prepare('DELETE FROM achievement_unlocks'),
      workerEnv.DB.prepare('DELETE FROM follows'),
      workerEnv.DB.prepare('DELETE FROM request_writes'),
      workerEnv.DB.prepare('DELETE FROM translation_requests'),
      workerEnv.DB.prepare('DELETE FROM display_name_changes'),
      workerEnv.DB.prepare('DELETE FROM profile_changes'),
      workerEnv.DB.prepare('DELETE FROM user_links'),
      workerEnv.DB.prepare('DELETE FROM reports'),
      workerEnv.DB.prepare('DELETE FROM sessions'),
      workerEnv.DB.prepare('DELETE FROM sign_in_failures'),
      workerEnv.DB.prepare('DELETE FROM users'),
      workerEnv.DB.prepare(
        `INSERT INTO users (id, username, email, password_hash, created_at)
         VALUES ('user-clean', 'user_clean', 'clean@example.com', 'test-hash', '2026-01-01T00:00:00.000Z')`,
      ),
    ]);
  });

  it('deletes expired sessions and stale sign-in failures', async () => {
    await workerEnv.DB.batch([
      workerEnv.DB.prepare(
        `INSERT INTO sessions (token_hash, user_id, created_at, expires_at)
         VALUES
          ('expired', 'user-clean', '2026-01-01T00:00:00.000Z', '2026-01-02T00:00:00.000Z'),
          ('live', 'user-clean', '2026-12-01T00:00:00.000Z', '2099-01-01T00:00:00.000Z')`,
      ),
      workerEnv.DB.prepare(
        `INSERT INTO sign_in_failures (username, failures, locked_until, updated_at)
         VALUES
          ('stale_user', 3, NULL, '2020-01-01T00:00:00.000Z'),
          ('fresh_user', 1, NULL, '2099-01-01T00:00:00.000Z'),
          ('locked_user', 5, '2099-01-01T00:00:00.000Z', '2020-01-01T00:00:00.000Z')`,
      ),
    ]);

    await cleanupExpired(workerEnv, Date.parse('2026-12-22T00:00:00.000Z'));

    const sessions = await workerEnv.DB.prepare(
      `SELECT token_hash FROM sessions ORDER BY token_hash`,
    ).all<{ token_hash: string }>();
    const failures = await workerEnv.DB.prepare(
      `SELECT username FROM sign_in_failures ORDER BY username`,
    ).all<{ username: string }>();

    expect(sessions.results.map((row) => row.token_hash)).toEqual(['live']);
    expect(failures.results.map((row) => row.username)).toEqual([
      'fresh_user',
      'locked_user',
    ]);
  });

  it('deletes display-name changes older than an hour', async () => {
    await workerEnv.DB.batch([
      workerEnv.DB.prepare(
        `INSERT INTO display_name_changes (user_id, at) VALUES
          ('user-clean', '2026-12-21T22:00:00.000Z'),
          ('user-clean', '2026-12-21T23:30:00.000Z')`,
      ),
    ]);

    await cleanupExpired(workerEnv, Date.parse('2026-12-22T00:00:00.000Z'));

    const changes = await workerEnv.DB.prepare(
      `SELECT at FROM display_name_changes ORDER BY at`,
    ).all<{ at: string }>();
    expect(changes.results.map((row) => row.at)).toEqual([
      '2026-12-21T23:30:00.000Z',
    ]);
  });

  it('deletes profile changes older than an hour', async () => {
    await workerEnv.DB.batch([
      workerEnv.DB.prepare(
        `INSERT INTO profile_changes (user_id, at) VALUES
          ('user-clean', '2026-12-21T22:00:00.000Z'),
          ('user-clean', '2026-12-21T23:30:00.000Z')`,
      ),
    ]);

    await cleanupExpired(workerEnv, Date.parse('2026-12-22T00:00:00.000Z'));

    const changes = await workerEnv.DB.prepare(
      `SELECT at FROM profile_changes ORDER BY at`,
    ).all<{ at: string }>();
    expect(changes.results.map((row) => row.at)).toEqual([
      '2026-12-21T23:30:00.000Z',
    ]);
  });

  it('deletes request writes older than an hour', async () => {
    await workerEnv.DB.batch([
      workerEnv.DB.prepare(
        `INSERT INTO request_writes (user_id, at) VALUES
          ('user-clean', '2026-12-21T22:00:00.000Z'),
          ('user-clean', '2026-12-21T23:30:00.000Z')`,
      ),
    ]);

    await cleanupExpired(workerEnv, Date.parse('2026-12-22T00:00:00.000Z'));

    const writes = await workerEnv.DB.prepare(
      `SELECT at FROM request_writes ORDER BY at`,
    ).all<{ at: string }>();
    expect(writes.results.map((row) => row.at)).toEqual([
      '2026-12-21T23:30:00.000Z',
    ]);
  });
});
