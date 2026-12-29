import type { ViewSettings } from '@nova/shared';
import { useState } from 'react';
import { useDatabaseContext } from '../database-context';

type Choice = 'timelineScale' | 'showTable' | 'collapsedGroups';

/** Ko'rinish sozlamasi. Tahrirlay olmaydigan odamda saqlanmaydi, faqat o'z ekranida o'zgaradi. */
export function useViewChoice<K extends Choice>(key: K) {
  const { view, actions, canEdit } = useDatabaseContext();
  const [own, setOwn] = useState<ViewSettings[K] | null>(null);
  const value: ViewSettings[K] = own ?? view[key];
  const change = (next: ViewSettings[K]) =>
    canEdit ? actions.configureView({ [key]: next }) : setOwn(next);
  return [value, change] as const;
}
