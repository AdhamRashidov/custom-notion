'use client';

import type { CARD_SIZES } from '@nova/shared';
import { Plus } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Card } from '../card/card';
import { CardPreview } from '../card/card-preview';
import { useCardProps } from '../card/use-card-props';
import { usePreviews } from '../card/use-previews';
import { useDatabaseContext } from '../database-context';
import { type Group, valuesInGroup } from '../group/group';
import { GroupSections } from '../group/group-sections';
import { useGroups } from '../group/use-groups';
import { useRowMoves } from '../group/use-row-moves';
import type { LayoutProps } from '../layouts';
import { LoadMore } from '../load-more';
import { scrollAtEdge } from '../use-drag';
import { useLimit } from '../use-limit';

// `tile` = preview va nom qatori: "New page" katagi yolg'iz qatorda ham karta bo'yida turadi
const SIZES: Record<(typeof CARD_SIZES)[number], { grid: string; preview: string; tile: string }> =
  {
    small: {
      grid: 'grid-cols-[repeat(auto-fill,minmax(min(100%,170px),1fr))]',
      preview: 'h-24',
      tile: 'min-h-[134px]',
    },
    medium: {
      grid: 'grid-cols-[repeat(auto-fill,minmax(min(100%,240px),1fr))]',
      preview: 'h-36',
      tile: 'min-h-[182px]',
    },
    large: {
      grid: 'grid-cols-[repeat(auto-fill,minmax(min(100%,320px),1fr))]',
      preview: 'h-52',
      tile: 'min-h-[246px]',
    },
  };
const CARDS_AT_ONCE = 50;

export function GalleryView(props: LayoutProps) {
  const { property, ...groups } = useGroups(props.rows);
  const moves = useRowMoves({ groups: groups.all, property, axis: 'x' });
  const cardProps = useCardProps(props, moves);
  return (
    <div className="pt-1" onDragOver={scrollAtEdge}>
      <GroupSections
        groups={groups}
        property={property}
        onAddRow={props.onAddRow}
        isOver={moves.isOver}
      >
        {(group) => (
          <Cards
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

type CardsProps = {
  group: Group;
  newRowId?: string;
  cardProps: ReturnType<typeof useCardProps>;
  dropProps: object;
  onAdd?: () => void;
};

function Cards({ group, newRowId, cardProps, dropProps, onAdd }: CardsProps) {
  const { view } = useDatabaseContext();
  const { grid, preview, tile } = SIZES[view.cardSize];
  const { shown, rest, loadMore } = useLimit(
    group.rows,
    CARDS_AT_ONCE,
    ({ page }) => page.id === newRowId,
  );
  const previews = usePreviews(shown);
  const hasPreview = view.cardPreview !== 'none';
  return (
    <div {...dropProps}>
      <div role="list" aria-label={group.label || view.name} className={cn('grid gap-3', grid)}>
        {shown.map((row) => (
          <Card
            key={row.page.id}
            {...cardProps(row, group)}
            markerClassName="inset-y-0 w-1 data-[marker=after]:-right-2 data-[marker=before]:-left-2"
            cover={
              hasPreview && (
                <CardPreview
                  page={row.page}
                  content={previews[row.page.id]}
                  fit={view.fitImage}
                  className={preview}
                />
              )
            }
          />
        ))}
        {onAdd && (
          <button
            type="button"
            className={cn(
              'bg-muted/60 text-muted-foreground hover:bg-muted flex items-center justify-center gap-1.5 rounded-[10px] text-sm',
              hasPreview ? tile : 'min-h-[38px]',
            )}
            onClick={onAdd}
          >
            <Plus className="size-4" /> New page
          </button>
        )}
      </div>
      <LoadMore rest={rest} onClick={loadMore} className="mt-2 rounded-md" />
    </div>
  );
}
