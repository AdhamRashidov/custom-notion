import { generateKeyBetween, generateNKeysBetween } from 'fractional-indexing';
import { RuleViolationError } from '../../../shared/domain/domain-error.js';

export type Sibling = { id: string; position: string };

/** Ro'yxatdagi yangi joy. `renumbered`: yangi kalit olgan qo'shnilar, odatda bo'sh. */
export type Slot = { position: string; renumbered: Sibling[] };

/** Bir oraliqqa qayta-qayta joylansa kalit uzayaveradi va oxiri indeksga sig'may qoladi. */
export const MAX_POSITION_LENGTH = 200;

/** Funksiyalarga beriladigan `siblings` position bo'yicha saralangan bo'lishi kerak. */
export function slotAtEnd(siblings: Sibling[]): Slot {
  return slotAt(siblings, siblings.length);
}

/** `afterId` dan keyingi joy; null = ro'yxat boshi. */
export function slotAfter(siblings: Sibling[], afterId: string | null): Slot {
  if (afterId === null) return slotAt(siblings, 0);
  const index = siblings.findIndex((s) => s.id === afterId);
  if (index === -1) throw new RuleViolationError('The target position is not in this list');
  return slotAt(siblings, index + 1);
}

function slotAt(siblings: Sibling[], index: number): Slot {
  const position = generateKeyBetween(
    siblings[index - 1]?.position ?? null,
    siblings[index]?.position ?? null,
  );
  if (position.length <= MAX_POSITION_LENGTH) return { position, renumbered: [] };

  const keys = generateNKeysBetween(null, null, siblings.length + 1);
  const [fresh] = keys.splice(index, 1);
  return {
    position: fresh!,
    renumbered: siblings.map(({ id }, i) => ({ id, position: keys[i]! })),
  };
}
