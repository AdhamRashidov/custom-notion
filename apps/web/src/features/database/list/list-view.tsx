'use client';

import { Plus } from 'lucide-react';
import { useCardProps } from '../card/use-card-props';
import { useDatabaseContext } from '../database-context';
import { type Group, valuesInGroup } from '../group/group';
import { GroupSections } from '../group/group-sections';
import { useGroups } from '../group/use-groups';
import { useRowMoves } from '../group/use-row-moves';
import type { LayoutProps } from '../layouts';
import { LoadMore } from '../load-more';
import { scrollAtEdge } from '../use-drag';
import { useLimit } from '../use-limit';
import { ListRow } from './list-row';

const ROWS_AT_ONCE = 50;

export function ListView(props: LayoutProps) {
  const { property, ...groups } = useGroups(props.rows);
  const moves = useRowMoves({ groups: groups.all, property });
  const cardProps = useCardProps(props, moves);
  return (
    <div onDragOver={scrollAtEdge}>
      <GroupSections
        groups={groups}
        property={property}
        onAddRow={props.onAddRow}
        isOver={moves.isOver}
      >
        {(group) => (
          <Rows
            group={group}
            newRowId={props.newRow?.id}
            cardProps={cardProps}
            dropProps={moves.groupProps(group.key)}
            onAdd={
              props.onAddRow && (() => props.onAddRow?.({ values: valuesInGroup(property, group) }))
            }
          />
        )}
      </GroupSections>
      {moves.sortDialog}
    </div>
  );
}

type RowsProps = {
  group: Group;
  newRowId?: string;
  cardProps: ReturnType<typeof useCardProps>;
  dropProps: object;
  onAdd?: () => void;
};

function Rows({ group, newRowId, cardProps, dropProps, onAdd }: RowsProps) {
  const { view } = useDatabaseContext();
  const { shown, rest, loadMore } = useLimit(
    group.rows,
    ROWS_AT_ONCE,
    ({ page }) => page.id === newRowId,
  );
  return (
    <div {...dropProps}>
      <div role="list" aria-label={group.label || view.name}>
        {shown.map((row) => (
          <ListRow key={row.page.id} {...cardProps(row, group)} />
        ))}
      </div>
      <LoadMore rest={rest} onClick={loadMore} className="h-[31px] rounded-md" />
      {onAdd && (
        <button
          type="button"
          className="text-muted-foreground hover:bg-accent flex h-[31px] w-full items-center gap-1.5 rounded-md px-2 text-sm"
          onClick={onAdd}
        >
          <Plus className="size-4" /> New page
        </button>
      )}
    </div>
  );
}
