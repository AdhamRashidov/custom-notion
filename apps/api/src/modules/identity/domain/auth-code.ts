import { randomInt } from 'node:crypto';
import { CODE_LENGTH, CODE_RESEND_SECONDS } from '@nova/shared';
import { hashSecret } from './secret.js';

const CODE_TTL_MS = 10 * 60_000;
export const MAX_CODE_ATTEMPTS = 5;

/** `flowHash` kodni uni so'ragan brauzerga bog'laydi: begona odam uni bekor qila yoki ishlata olmaydi. */
export type AuthCode = { flowHash: string; email: string; codeHash: string; expiresAt: Date };

export function hashCode(email: string, code: string): string {
  return hashSecret(`${email}:${code}`);
}

/** Ochiq kod faqat emailga ketadi, bazada xeshi saqlanadi. */
export function issueCode(
  flowHash: string,
  email: string,
  now = new Date(),
): { code: string; record: AuthCode } {
  const code = String(randomInt(10 ** CODE_LENGTH)).padStart(CODE_LENGTH, '0');
  const expiresAt = new Date(now.getTime() + CODE_TTL_MS);
  return { code, record: { flowHash, email, codeHash: hashCode(email, code), expiresAt } };
}

/** Muddati shundan keyin tugaydigan kod hozirgina yuborilgan: ikkinchi xat shart emas. */
export function resendCutoff(now = new Date()): Date {
  return new Date(now.getTime() + CODE_TTL_MS - CODE_RESEND_SECONDS * 1000);
}
