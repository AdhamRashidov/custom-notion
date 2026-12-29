import { isComputed, type Property } from '@nova/shared';
import { useState } from 'react';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { can } from '@/features/pages/page-permissions';
import { useReorderPage } from '@/features/pages/use-pages';
import { useDatabaseContext } from '../database-context';
import { cellValue, type Row } from '../rows';
import { type DragItem, type DropTarget, useDrag } from '../use-drag';
import { type Group, placeInList, valueInGroup } from './group';

/** Bitta kartaning menyudan bajariladigan ko'chirishlari. */
export type RowMoves = {
  groups: Group[];
  current: string;
  toGroup: (key: string) => void;
  /** Chetdagi yoki saralangan qatorda bo'lmaydi */
  up?: () => void;
  down?: () => void;
};

type Options = {
  groups: Group[];
  property?: Property;
  /** Yonma-yon turgan kartalar chapdan o'ngga joylashadi */
  axis?: 'x' | 'y';
};

/**
 * Qatorni guruhlar orasida va ichida ko'chirish: boshqa guruhga o'tsa qiymati, saralanmagan
 * ko'rinishda joyi ham o'zgaradi.
 */
export function useRowMoves({ groups, property, axis }: Options) {
  const { page: database, rows, view, actions } = useDatabaseContext();
  const reorder = useReorderPage(database.workspaceId);
  const [unsorted, setUnsorted] = useState<(() => void) | null>(null);
  const isSorted = view.sorts.length > 0;
  const isFixed = property !== undefined && isComputed(property.type);

  const place = (row: Row, { group, id, after }: DropTarget) => {
    const members = groups.find(({ key }) => key === group)?.rows ?? [];
    const ids = (list: Row[]) => list.map(({ page }) => page.id);
    const afterId = placeInList(ids(rows), ids(members), row.page.id, { id, after });
    if (afterId !== undefined) reorder.mutate({ page: row.page, afterId });
  };
  const move = (item: DragItem, target: DropTarget) => {
    const row = rows.find(({ page }) => page.id === item.id);
    const group = groups.find(({ key }) => key === target.group);
    if (!row || !group) return;
    if (item.group !== group.key) {
      if (!property || isFixed) return;
      const value = valueInGroup(property, cellValue(property, row), item.group, group);
      actions.setValue(row.page, property.id, value);
      if (!isSorted) place(row, target);
    } else if (!isSorted) place(row, target);
    else if (target.id !== item.id) setUnsorted(() => () => place(row, target));
  };

  const drag = useDrag({
    axis,
    canDrop: (item, group) => item.group === group || !isFixed,
    onDrop: move,
  });

  const movesOf = (row: Row, { key, rows: members }: Group): RowMoves | undefined => {
    if (!can(row.page, 'content')) return undefined;
    const item = { group: key, id: row.page.id };
    const index = members.indexOf(row);
    const beside = (step: 1 | -1) => {
      const neighbour = isSorted ? undefined : members[index + step];
      return (
        neighbour && (() => move(item, { group: key, id: neighbour.page.id, after: step === 1 }))
      );
    };
    return {
      groups: isFixed || !property ? [] : groups,
      current: key,
      toGroup: (target) => move(item, { group: target, id: null, after: true }),
      up: beside(-1),
      down: beside(1),
    };
  };

  const sortDialog = unsorted && (
    <ConfirmDialog
      open
      onOpenChange={() => setUnsorted(null)}
      title="Would you like to remove sorting?"
      description="Pages can’t be moved by hand while the view is sorted."
      confirmLabel="Remove"
      onConfirm={() => {
        actions.configureView({ sorts: [] });
        unsorted();
        setUnsorted(null);
      }}
    />
  );
  return { ...drag, movesOf, sortDialog };
}
