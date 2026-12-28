import { createHash, randomInt } from 'node:crypto';
import { CODE_LENGTH } from '@nova/shared';

export const CODE_TTL_MS = 10 * 60_000;
export const MAX_CODE_ATTEMPTS = 5;

export type AuthCode = { email: string; codeHash: string; expiresAt: Date };

export function hashCode(email: string, code: string): string {
  return createHash('sha256').update(`${email}:${code}`).digest('hex');
}

/** Ochiq kod faqat emailga ketadi, bazada xeshi saqlanadi. */
export function issueCode(email: string, now = new Date()): { code: string; record: AuthCode } {
  const code = String(randomInt(10 ** CODE_LENGTH)).padStart(CODE_LENGTH, '0');
  const expiresAt = new Date(now.getTime() + CODE_TTL_MS);
  return { code, record: { email, codeHash: hashCode(email, code), expiresAt } };
}
