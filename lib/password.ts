import { createHash, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
export const digest = (s: string) => createHash('sha256').update(s).digest('hex');
export const passwordHash = (password: string, salt = randomBytes(16).toString('hex')) =>
  salt + ':' + scryptSync(password, salt, 64).toString('hex');
export function verifyPassword(password: string, hash: string) {
  const [salt, expected] = hash.split(':');
  if (!expected) return false;
  const actual = passwordHash(password, salt).split(':')[1];
  return actual.length === expected.length && timingSafeEqual(Buffer.from(actual),Buffer.from(expected));
}
