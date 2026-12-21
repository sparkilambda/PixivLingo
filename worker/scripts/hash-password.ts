import { normalizeUsername } from '../src/credentials.ts';
import { hashPassword, normalizePassword } from '../src/password.ts';

function sqlString(value: string): string {
  return `'${value.replaceAll("'", "''")}'`;
}

function fail(message: string): never {
  console.error(message);
  process.exit(1);
  throw new Error(message);
}

if (process.stdin.isTTY) {
  fail(
    'Pipe the username and the password on separate lines. Do not pass them as arguments.',
  );
}

const chunks: Buffer[] = [];
for await (const chunk of process.stdin) {
  chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
}

const raw = Buffer.concat(chunks).toString('utf8');
const newline = raw.indexOf('\n');
if (newline < 0) {
  fail(
    'Expected the username on the first line and the password on the following lines.',
  );
}

const username = normalizeUsername(raw.slice(0, newline));
const password = normalizePassword(raw.slice(newline + 1).replace(/\n$/, ''));
if (!username) {
  fail('Username must be 3 to 32 characters of a-z, 0-9, and underscore.');
}
if (!password) {
  fail('Password must be 10 to 128 characters.');
}

const passwordHash = await hashPassword(password);
const quotedUsername = sqlString(username);
const quotedHash = sqlString(passwordHash);
process.stdout.write(
  `UPDATE users SET password_hash = ${quotedHash} WHERE username = ${quotedUsername};\nDELETE FROM sign_in_failures WHERE username = ${quotedUsername};\n`,
);
