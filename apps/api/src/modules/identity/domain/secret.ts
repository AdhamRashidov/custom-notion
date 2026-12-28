import { createHash } from 'node:crypto';

/** Token va kodlar bazada faqat shu xesh ko'rinishida saqlanadi. */
export function hashSecret(secret: string): string {
  return createHash('sha256').update(secret).digest('hex');
}
