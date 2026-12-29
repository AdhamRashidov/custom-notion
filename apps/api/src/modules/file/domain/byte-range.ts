/** Ikkala chegarasi ham kiradi. */
export type ByteRange = { start: number; end: number };

/**
 * HTTP `Range`: video o'rtasidan ochilganda shu keladi. `null` = butun fayl (sarlavha yo'q, tushunarsiz
 * yoki bir nechta oraliq), `unsatisfiable` = fayldan tashqarida.
 */
export function parseRange(
  header: string | undefined,
  size: number,
): ByteRange | null | 'unsatisfiable' {
  const [, from, to] = /^bytes=(\d*)-(\d*)$/.exec(header?.trim() ?? '') ?? [];
  if (from === undefined || to === undefined || (!from && !to)) return null;
  if (!from) {
    const length = Math.min(Number(to), size);
    return length ? { start: size - length, end: size - 1 } : 'unsatisfiable';
  }
  const start = Number(from);
  if (to && Number(to) < start) return null;
  if (start >= size) return 'unsatisfiable';
  return { start, end: to ? Math.min(Number(to), size - 1) : size - 1 };
}
