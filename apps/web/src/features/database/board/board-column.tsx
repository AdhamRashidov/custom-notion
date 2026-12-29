'use client';

import type { Property } from '@nova/shared';
import { MoreHorizontal, Plus } from 'lucide-react';
import type { ComponentProps } from 'react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { Card } from '../card/card';
import { CardPreview } from '../card/card-preview';
import type { useCardProps } from '../card/use-card-props';
import { usePreviews } from '../card/use-previews';
import { useDatabaseContext } from '../database-context';
import { type Group, valuesInGroup } from '../group/group';
import { groupColors, GroupLabel } from '../group/group-label';
import { GroupMenu } from '../group/group-menu';
import type { LayoutProps } from '../layouts';
import { LoadMore } from '../load-more';
import { useLimit } from '../use-limit';

const CARDS_AT_ONCE = 25;

type Props = {
  group: Group;
  property: Property;
  width: number;
  newRowId?: string;
  cardProps: ReturnType<typeof useCardProps>;
  onAddRow: LayoutProps['onAddRow'];
  /** Boshqa ustundagi karta shu ustun ustida */
  isOver: boolean;
  /** Ustunning o'zi sudralganda tushadigan joy */
  marker?: 'before' | 'after';
  dropProps: ComponentProps<'section'>;
  cardDropProps: ComponentProps<'div'>;
  headerProps?: ComponentProps<'div'>;
};

export function BoardColumn({
  group,
  property,
  width,
  newRowId,
  cardProps,
  onAddRow,
  isOver,
  marker,
  dropProps,
  cardDropProps,
  headerProps,
}: Props) {
  const { view, canEdit } = useDatabaseContext();
  const { shown, rest, loadMore } = useLimit(
    group.rows,
    CARDS_AT_ONCE,
    ({ page }) => page.id === newRowId,
  );
  const previews = usePreviews(shown);
  const add = (atStart: boolean) => onAddRow?.({ values: valuesInGroup(property, group), atStart });
  return (
    <section
      aria-label={group.label}
      {...dropProps}
      className={cn('relative flex', dropProps.className)}
      style={{ width, ...groupColors(group, view.colorColumns) }}
    >
      {marker && (
        <span
          aria-hidden
          className={cn(
            'bg-primary/50 absolute inset-y-0 w-1 rounded-full',
            marker === 'before' ? '-left-2' : '-right-2',
          )}
        />
      )}
      {/* Tashqi quti qatordagi eng baland ustun bo'yicha: karta uning bo'sh joyiga ham tushadi */}
      <div className="min-w-0 flex-1" {...cardDropProps}>
        <div
          className={cn('rounded-[10px] bg-(--tint) px-2 pb-2', isOver && 'ring-primary/40 ring-2')}
        >
          <div
            className={cn(
              'group/header flex h-10 items-center gap-2',
              headerProps && 'cursor-grab',
            )}
            {...headerProps}
          >
            <GroupLabel group={group} property={property} />
            {!view.hideCounts && <span className="text-sm text-(--ink)">{group.rows.length}</span>}
            <span className="ml-auto flex text-(--ink) opacity-0 group-focus-within/header:opacity-100 group-hover/header:opacity-100 has-[[data-state=open]]:opacity-100 [@media(hover:none)]:opacity-100">
              {canEdit && (
                <GroupMenu group={group}>
                  <Button variant="ghost" size="icon-sm" aria-label={`Actions for ${group.label}`}>
                    <MoreHorizontal />
                  </Button>
                </GroupMenu>
              )}
              {onAddRow && (
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`New page in ${group.label}`}
                  onClick={() => add(true)}
                >
                  <Plus />
                </Button>
              )}
            </span>
          </div>
          <div role="list" aria-label={`${group.label} pages`} className="flex flex-col gap-2">
            {shown.map((row) => (
              <Card
                key={row.page.id}
                {...cardProps(row, group)}
                markerClassName="inset-x-0 h-1 data-[marker=after]:-bottom-1.5 data-[marker=before]:-top-1.5"
                cover={
                  view.cardPreview !== 'none' &&
                  (row.page.cover || previews[row.page.id]?.length) && (
                    <CardPreview
                      page={row.page}
                      content={previews[row.page.id]}
                      fit={view.fitImage}
                      className="h-32"
                    />
                  )
                }
              />
            ))}
          </div>
          <LoadMore rest={rest} onClick={loadMore} className="mt-2 rounded-[10px] text-(--ink)" />
          {onAddRow && (
            <button
              type="button"
              className="hover:bg-accent mt-2 flex h-[38px] w-full items-center gap-1.5 rounded-[10px] px-2.5 text-sm font-medium text-(--ink) ring-1 ring-(--edge) ring-inset"
              onClick={() => add(false)}
            >
              <Plus className="size-4" /> New page
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
