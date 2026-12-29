import { useEffect, useEffectEvent, useState } from 'react';

export type Selection = {
  has: (id: string) => boolean;
  /** `extend`: oxirgi bosilganidan shu qatorgacha hammasi */
  toggle: (id: string, extend: boolean) => void;
  /** Hammasi belgilangan bo'lsa olib tashlaydi */
  toggleAll: (ids: string[]) => void;
  clear: () => void;
};

/** `ids`: ekrandagi tartib. Undan chiqib ketgan (o'chgan, filtrlangan) qator belgilanmagan hisoblanadi. */
export function useSelection(ids: string[]): Selection & { selected: string[] } {
  const [chosen, setChosen] = useState<ReadonlySet<string>>(new Set());
  const [anchor, setAnchor] = useState<string | null>(null);
  const selected = ids.filter((id) => chosen.has(id));
  const clear = () => setChosen(new Set());

  const clearOnEscape = useEffectEvent((event: KeyboardEvent) => {
    // Ochiq menyu yoki katak Escape'ni o'zi ishlatgan bo'lsa, belgilar qoladi
    if (event.key !== 'Escape' || event.defaultPrevented || selected.length === 0) return;
    event.preventDefault();
    clear();
  });
  useEffect(() => {
    const listener = (event: KeyboardEvent) => clearOnEscape(event);
    // Yon oynadan oldin: birinchi Escape belgini, ikkinchisi oynani yopadi
    document.addEventListener('keydown', listener);
    return () => document.removeEventListener('keydown', listener);
  }, []);

  return {
    selected,
    has: (id) => chosen.has(id),
    toggle: (id, extend) => {
      const [from, to] = [ids.indexOf(anchor ?? id), ids.indexOf(id)].sort((a, b) => a - b);
      const range = extend && from! >= 0 ? ids.slice(from, to! + 1) : [id];
      const next = new Set(selected);
      for (const each of range) {
        if (chosen.has(id)) next.delete(each);
        else next.add(each);
      }
      setChosen(next);
      setAnchor(id);
    },
    toggleAll: (group) => {
      const isFull = group.every((id) => chosen.has(id));
      const others = selected.filter((id) => !group.includes(id));
      setChosen(new Set(isFull ? others : [...others, ...group]));
    },
    clear,
  };
}
