import { generateKeyBetween } from 'fractional-indexing';
import { RuleViolationError } from '../../../shared/domain/domain-error.js';

export type Sibling = { id: string; position: string };

/** Ro'yxat oxiri uchun kalit. `siblings` position bo'yicha saralangan bo'lishi kerak. */
export function positionAtEnd(siblings: Sibling[]): string {
  return generateKeyBetween(siblings.at(-1)?.position ?? null, null);
}

/** `afterId` dan keyingi joy uchun kalit; null = ro'yxat boshi. Qo'shnilar qayta yozilmaydi. */
export function positionAfter(siblings: Sibling[], afterId: string | null): string {
  const index = afterId === null ? -1 : siblings.findIndex((s) => s.id === afterId);
  if (afterId !== null && index === -1) {
    throw new RuleViolationError('The target position is not in this list');
  }
  return generateKeyBetween(
    siblings[index]?.position ?? null,
    siblings[index + 1]?.position ?? null,
  );
}
