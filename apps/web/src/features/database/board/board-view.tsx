'use client';

import type { CARD_SIZES } from '@nova/shared';
import { Eye } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useCardProps } from '../card/use-card-props';
import { useDatabaseContext } from '../database-context';
import { moveKey } from '../group/group';
import { GroupLabel } from '../group/group-label';
import { useGroups } from '../group/use-groups';
import { useRowMoves } from '../group/use-row-moves';
import type { LayoutProps } from '../layouts';
import { LoadMore } from '../load-more';
import { scrollAtEdge, useDrag } from '../use-drag';
import { useLimit } from '../use-limit';
import { BoardColumn } from './board-column';

const COLUMN_WIDTH: Record<(typeof CARD_SIZES)[number], number> = {
  small: 216,
  medium: 276,
  large: 356,
};
const COLUMNS_AT_ONCE = 50;

export function BoardView(props: LayoutProps) {
  const { view, actions, canEdit } = useDatabaseContext();
  const { property, ...groups } = useGroups(props.rows);
  const moves = useRowMoves({ groups: groups.all, property });
  const cardProps = useCardProps(props, moves);
  const { shown, rest, loadMore } = useLimit(groups.shown, COLUMNS_AT_ONCE);
  const columnDrag = useDrag({
    axis: 'x',
    onDrop: (item, { id, after }) => {
      if (id === null || id === item.id) return;
      const keys = groups.all.map(({ key }) => key);
      const others = keys.filter((key) => key !== item.id);
      const afterId = after ? id : (others[others.indexOf(id) - 1] ?? null);
      actions.configureView({ groupOrder: moveKey(keys, item.id, afterId) });
    },
  });
  // Ustun hozirgina o'chirilgan: server boshqasini tanlaguncha
  if (!property) return null;

  return (
    <div
      className="-mx-6 overflow-x-auto px-6 pt-1 pb-4 sm:-mx-24 sm:px-24"
      onDragOver={scrollAtEdge}
    >
      <div className="flex w-max gap-3" {...columnDrag.groupProps('')}>
        {shown.map((group) => {
          const item = { group: '', id: group.key };
          return (
            <BoardColumn
              key={group.key}
              group={group}
              property={property}
              width={COLUMN_WIDTH[view.cardSize]}
              newRowId={props.newRow?.id}
              cardProps={cardProps}
              onAddRow={props.onAddRow}
              isOver={moves.isOver(group.key)}
              marker={columnDrag.markerOf(item)}
              dropProps={{
                ...columnDrag.dropProps(item),
                className: columnDrag.dragged?.id === group.key ? 'opacity-50' : undefined,
              }}
              cardDropProps={moves.groupProps(group.key)}
              headerProps={canEdit ? columnDrag.itemProps(item) : undefined}
            />
          );
        })}
        <LoadMore rest={rest} onClick={loadMore} className="w-40 rounded-md" />
        {groups.hidden.length > 0 && (
          <section aria-label="Hidden groups" className="w-56">
            <h3 className="text-muted-foreground px-2 py-2 text-sm font-medium">Hidden groups</h3>
            {groups.hidden.map((group) => (
              <div
                key={group.key}
                className={cn(
                  'flex h-9 items-center gap-2 rounded-md px-2',
                  moves.isOver(group.key) && 'bg-primary/10',
                )}
                {...moves.groupProps(group.key)}
              >
                <GroupLabel group={group} property={property} />
                <span className="text-muted-foreground text-sm">{group.rows.length}</span>
                {canEdit && (
                  <button
                    type="button"
                    aria-label={`Show ${group.label}`}
                    className="text-muted-foreground hover:bg-accent ml-auto rounded-sm p-1"
                    onClick={() =>
                      actions.configureView({
                        hiddenGroups: view.hiddenGroups.filter((key) => key !== group.key),
                      })
                    }
                  >
                    <Eye className="size-4" />
                  </button>
                )}
              </div>
            ))}
          </section>
        )}
      </div>
      {moves.sortDialog}
    </div>
  );
}
