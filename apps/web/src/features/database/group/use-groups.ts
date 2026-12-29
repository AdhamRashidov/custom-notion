import { NO_GROUP, type Property } from '@nova/shared';
import { useState } from 'react';
import { useDatabaseContext, usePersonName } from '../database-context';
import type { Row } from '../rows';
import { type Groups, groupRows } from './group';

/** Guruhlanmagan ko'rinish bitta nomsiz guruhdan iborat; unda `property` bo'lmaydi. */
export function useGroups(rows: Row[]): Groups & { property?: Property } {
  const { properties, view } = useDatabaseContext();
  const personName = usePersonName();
  const property = properties.find((p) => p.id === view.groupBy);
  if (property) return { property, ...groupRows(rows, property, view, personName) };
  const all = [{ key: NO_GROUP, label: '', value: null, rows }];
  return { all, shown: all, hidden: [] };
}

/** Ko'rinishni o'zgartira olmaydigan odam guruhni faqat o'zi uchun yopadi. */
export function useCollapsedGroups() {
  const { view, actions, canEdit } = useDatabaseContext();
  const [own, setOwn] = useState(view.collapsedGroups);
  const collapsed = canEdit ? view.collapsedGroups : own;
  const toggle = (key: string) => {
    const next = collapsed.includes(key)
      ? collapsed.filter((other) => other !== key)
      : [...collapsed, key];
    if (canEdit) actions.configureView({ collapsedGroups: next });
    else setOwn(next);
  };
  return { collapsed, toggle };
}
