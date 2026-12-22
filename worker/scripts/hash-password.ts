import process from 'node:process';
import { normalizeUsername } from '../src/credentials.ts';
import { hashPassword, normalizePassword } from '../src/password.ts';
import { passwordResetSql } from './password-reset-sql.ts';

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

const chunks: Uint8Array[] = [];
for await (const chunk of process.stdin) {
  if (typeof chunk === 'string') {
    chunks.push(Buffer.from(chunk));
    continue;
  }
  if (chunk instanceof Uint8Array) {
    chunks.push(chunk);
  }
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
  fail('Password must be 6 to 128 characters.');
}

const passwordHash = await hashPassword(password);
process.stdout.write(passwordResetSql(username, passwordHash));
