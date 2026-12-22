function sqlString(value: string): string {
  return `'${value.replaceAll("'", "''")}'`;
}

/** SQL that sets a new password hash and signs the user out everywhere. */
export function passwordResetSql(
  username: string,
  passwordHash: string,
): string {
  const quotedUsername = sqlString(username);
  const quotedHash = sqlString(passwordHash);
  return `UPDATE users SET password_hash = ${quotedHash} WHERE username = ${quotedUsername};\nDELETE FROM sign_in_failures WHERE username = ${quotedUsername};\nDELETE FROM sessions WHERE user_id = (SELECT id FROM users WHERE username = ${quotedUsername});\n`;
}
