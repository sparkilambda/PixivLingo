import {
  ACHIEVEMENTS,
  achievementById,
  isAchievementId,
  type AchievementId,
} from '../../src/lib/achievements';
import type { UserAchievement } from '../../src/lib/types';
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

export async function loadProfileAchievements(
  env: Env,
  userId: string,
  showIllust: boolean,
): Promise<UserAchievement[]> {
  const rows = await env.DB.prepare(
    `SELECT
       u.achievement AS achievement,
       u.level AS level,
       u.unlocked_at AS unlocked_at,
       CASE
         WHEN u.achievement = 'regions' THEN r.illust_id
         ELSE rr.illust_id
       END AS illust_id
     FROM achievement_unlocks u
     LEFT JOIN regions r
       ON u.achievement = 'regions' AND r.id = u.source_id
     LEFT JOIN candidates c
       ON u.achievement = 'translations' AND c.id = u.source_id
     LEFT JOIN regions rr ON rr.id = c.region_id
     WHERE u.user_id = ?
     ORDER BY u.achievement, u.level`,
  )
    .bind(userId)
    .all<{
      achievement: string;
      level: number;
      unlocked_at: string;
      illust_id: string | null;
    }>();

  const grouped = new Map<AchievementId, UserAchievement>();
  for (const row of rows.results) {
    if (!isAchievementId(row.achievement)) {
      continue;
    }
    const current = grouped.get(row.achievement) ?? {
      id: row.achievement,
      level: 0,
      history: [],
    };
    current.history.push({
      level: row.level,
      unlockedAt: row.unlocked_at,
      illustId: showIllust ? row.illust_id : null,
    });
    current.level = Math.max(current.level, row.level);
    grouped.set(row.achievement, current);
  }

  const achievements: UserAchievement[] = [];
  for (const definition of ACHIEVEMENTS) {
    const entry = grouped.get(definition.id);
    if (entry && entry.level > 0) {
      achievements.push(entry);
    }
  }
  return achievements;
}
