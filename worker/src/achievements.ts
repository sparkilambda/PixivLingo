import {
  achievementById,
  type AchievementId,
} from '../../src/lib/achievements';
import type { Env } from './env';

export type AchievementUnlock = {
  achievement: AchievementId;
  level: number;
  unlockedAt: string;
  sourceId: string | null;
};

const REGION_COUNT = `SELECT COUNT(*) FROM regions
  WHERE author_id = ? AND deleted_at IS NULL`;

const TRANSLATION_COUNT = `SELECT COUNT(*)
  FROM candidates c
  JOIN regions r ON r.id = c.region_id
  WHERE c.author_id = ? AND c.deleted_at IS NULL AND r.deleted_at IS NULL`;

function countSql(metric: AchievementId): string {
  return metric === 'regions' ? REGION_COUNT : TRANSLATION_COUNT;
}

/** Unlock rows for levels the new count has reached. Safe to repeat. */
export function unlockStatements(
  env: Env,
  userId: string,
  metric: AchievementId,
  sourceId: string,
  now: string,
): D1PreparedStatement[] {
  const definition = achievementById(metric);
  if (!definition) {
    return [];
  }
  return definition.levels.map((threshold, index) =>
    env.DB.prepare(
      `INSERT OR IGNORE INTO achievement_unlocks
        (user_id, achievement, level, unlocked_at, source_id)
       SELECT ?, ?, ?, ?, ?
       WHERE (${countSql(metric)}) >= ?`,
    ).bind(userId, metric, index + 1, now, sourceId, userId, threshold),
  );
}

export async function loadUnlocks(
  env: Env,
  userId: string,
): Promise<AchievementUnlock[]> {
  const rows = await env.DB.prepare(
    `SELECT achievement, level, unlocked_at, source_id
     FROM achievement_unlocks
     WHERE user_id = ?
     ORDER BY achievement, level`,
  )
    .bind(userId)
    .all<{
      achievement: string;
      level: number;
      unlocked_at: string;
      source_id: string | null;
    }>();
  const unlocks: AchievementUnlock[] = [];
  for (const row of rows.results) {
    if (row.achievement !== 'translations' && row.achievement !== 'regions') {
      continue;
    }
    unlocks.push({
      achievement: row.achievement,
      level: row.level,
      unlockedAt: row.unlocked_at,
      sourceId: row.source_id,
    });
  }
  return unlocks;
}
