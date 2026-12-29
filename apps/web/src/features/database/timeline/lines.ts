import type { Property, RowValues } from '@nova/shared';
import { type Group, valuesInGroup } from '../group/group';
import type { Row } from '../rows';

export const LINE_HEIGHT = 35;

export type Line = { key: string; group: Group } & (
  | { kind: 'row'; row: Row }
  | { kind: 'group'; isCollapsed: boolean }
  /** "+ New"; guruhda shu guruhning qiymati bilan ochiladi */
  | { kind: 'new'; values: RowValues }
);

type Options = {
  groups: Group[];
  /** Guruhlanmagan bo'lsa yo'q */
  property?: Property;
  collapsed: string[];
  canAdd: boolean;
};

/** Ekrandagi qatorlar tepadan pastga. Hammasi bir xil balandlikda: faqat ko'rinadigani chiziladi. */
export function toLines({ groups, property, collapsed, canAdd }: Options): Line[] {
  return groups.flatMap((group): Line[] => {
    const isCollapsed = property !== undefined && collapsed.includes(group.key);
    const header: Line[] = property
      ? [{ kind: 'group', key: `group:${group.key}`, group, isCollapsed }]
      : [];
    if (isCollapsed) return header;
    const values = valuesInGroup(property, group);
    return [
      ...header,
      // Multi-select'da bitta qator bir nechta guruhda turadi
      ...group.rows.map((row): Line => ({
        kind: 'row',
        key: `${group.key}:${row.page.id}`,
        group,
        row,
      })),
      ...(canAdd ? [{ kind: 'new' as const, key: `new:${group.key}`, group, values }] : []),
    ];
  });
}

/** Aylantirilgan joyda ko'rinadigan bo'lak, chetida biroz zaxira bilan. */
export function visibleSlice(top: number, height: number, count: number): [number, number] {
  const spare = 5;
  const first = Math.max(0, Math.floor(top / LINE_HEIGHT) - spare);
  return [first, Math.min(count, Math.ceil((top + height) / LINE_HEIGHT) + spare)];
}
