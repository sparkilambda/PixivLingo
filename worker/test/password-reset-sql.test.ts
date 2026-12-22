import { describe, expect, it } from 'vitest';
import { passwordResetSql } from '../scripts/password-reset-sql';

describe('passwordResetSql', () => {
  it("updates the hash, clears failures, and deletes that user's sessions", () => {
    const sql = passwordResetSql('reader', 'hash-value');

    expect(sql).toContain(
      "UPDATE users SET password_hash = 'hash-value' WHERE username = 'reader';",
    );
    expect(sql).toContain(
      "DELETE FROM sign_in_failures WHERE username = 'reader';",
    );
    expect(sql).toContain(
      "DELETE FROM sessions WHERE user_id = (SELECT id FROM users WHERE username = 'reader');",
    );
  });
});
