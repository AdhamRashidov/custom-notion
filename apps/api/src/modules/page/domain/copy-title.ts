import { PAGE_TITLE_MAX } from '@nova/shared';

const SUFFIX = / \((\d+)\)$/;

/** Notion'dagidek: "Reja" → "Reja (1)" → "Reja (2)". Nomsiz sahifa nomsiz qoladi. */
export function copyTitle(title: string, taken: Iterable<string>): string {
  if (!title) return title;
  const used = new Set(taken);
  const base = title.replace(SUFFIX, '');
  for (let n = 1; ; n++) {
    const suffix = ` (${n})`;
    // Kesilgan joyda emoji yarmi qolib ketmasin
    const room = base.slice(0, PAGE_TITLE_MAX - suffix.length).replace(/[\uD800-\uDBFF]$/, '');
    const copy = room + suffix;
    if (!used.has(copy)) return copy;
  }
}
