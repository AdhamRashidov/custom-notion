import type { Group } from '../group/group';
import type { useRowMoves } from '../group/use-row-moves';
import type { LayoutProps } from '../layouts';
import type { Row } from '../rows';
import type { CardProps } from './card';

/** Board, List va Gallery qatorlari bir xil ochiladi, sudraladi va nomlanadi. */
export function useCardProps(
  { newRow, onRowNamed, openRowId, onOpenRow }: LayoutProps,
  { movesOf, markerOf, itemProps, dropProps }: ReturnType<typeof useRowMoves>,
) {
  return (row: Row, group: Group): CardProps => {
    const item = { group: group.key, id: row.page.id };
    const moves = movesOf(row, group);
    return {
      row,
      isNaming: newRow?.id === item.id && newRow.isNaming,
      onNamed: onRowNamed,
      isOpen: openRowId === item.id,
      onOpen: (mode) => onOpenRow(item.id, mode),
      moves,
      marker: markerOf(item),
      dragProps: moves && itemProps(item),
      dropProps: dropProps(item),
    };
  };
}
