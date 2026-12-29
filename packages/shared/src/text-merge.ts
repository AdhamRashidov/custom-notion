import type * as Y from 'yjs';

const CONTEXT = 40;
/** Uzun matnda avval shuncha harf aynan qidiriladi, topilmasa atrofi ko'riladi: butunini solishtirish sekin. */
const EXACT = 16;
const NEARBY = 1_000;

/** Matn ichidagi matn bo'lmagan narsa ham Yjs'da bitta joy egallaydi. */
const plainText = (text: Y.XmlText): string =>
  (text.toDelta() as { insert: unknown }[])
    .map(({ insert }) => (typeof insert === 'string' ? insert : '\uFFFC'))
    .join('');

/** `around` harflaridan nechtasi `text` da `at` dan boshlab `step` tomonga ketma-ket uchraydi. */
function countMatches(text: string, at: number, step: 1 | -1, around: string[]): number {
  let count = 0;
  for (const char of around) if (text[at + step * count] === char) count++;
  return count;
}

/** Bir tomoni aynan uchraydigan joylardan kutilganiga eng yaqini. */
function findExact(text: string, left: string, right: string): number | null {
  const sides = [
    { around: left.slice(-EXACT), shift: EXACT },
    { around: right.slice(0, EXACT), shift: 0 },
  ];
  for (const { around, shift } of sides) {
    if (around.length < EXACT) continue;
    const expected = Math.max(0, left.length - shift);
    const before = text.lastIndexOf(around, expected);
    const after = text.indexOf(around, expected);
    if (before < 0 && after < 0) continue;
    const isBefore = after < 0 || (before >= 0 && expected - before <= after - expected);
    return (isBefore ? before : after) + shift;
  }
  return null;
}

/**
 * `left` va `right` orasidagi joy `text` da qayerda: ikki tomoni eng ko'p mos kelgani, tengida eng yaqini.
 * Ularda allaqachon o'chirilgan harflar ham bo'lishi mumkin, bundaylari o'tkazib yuboriladi.
 */
export function locate(text: string, left: string, right: string): number {
  const before = left.slice(-CONTEXT).split('').reverse();
  const after = right.slice(0, CONTEXT).split('');
  const distance = (at: number) => Math.abs(at - left.length);
  if (text.length > 2 * NEARBY) {
    const exact = findExact(text, left, right);
    if (exact !== null) return exact;
  }
  const middle = Math.min(left.length, text.length);
  const start = Math.max(0, middle - NEARBY);
  const end = Math.min(text.length, middle + NEARBY);
  let best = { at: start, score: -1 };
  for (let at = start; at <= end; at++) {
    const score = countMatches(text, at - 1, -1, before) + countMatches(text, at, 1, after);
    const isBetter =
      score > best.score || (score === best.score && distance(at) < distance(best.at));
    if (isBetter) best = { at, score };
  }
  return best.at;
}

export function insertNear(
  target: Y.XmlText,
  { left, right, inserted }: { left: string; right: string; inserted: string },
): void {
  target.insert(locate(plainText(target), left, right), inserted);
}

/** `from` ni `to` ga aylantirgan tahrirni boshqa nusxada takrorlaydi. */
export function replayEdit(target: Y.XmlText, from: string, to: string): boolean {
  if (from === to) return false;
  const limit = Math.min(from.length, to.length);
  let start = 0;
  while (start < limit && from[start] === to[start]) start++;
  let end = 0;
  while (end < limit - start && from.at(-1 - end) === to.at(-1 - end)) end++;
  const removed = from.slice(start, from.length - end);
  const inserted = to.slice(start, to.length - end);

  const text = plainText(target);
  const at = locate(text, from.slice(0, start), from.slice(start));
  const isThere = removed !== '' && text.startsWith(removed, at);
  if (isThere) target.delete(at, removed.length);
  if (inserted) target.insert(at, inserted);
  return isThere || inserted !== '';
}
