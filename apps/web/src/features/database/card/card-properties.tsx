'use client';

import { TITLE_ID } from '@nova/shared';
import { can } from '@/features/pages/page-permissions';
import { cn } from '@/lib/utils';
import { useDatabaseContext } from '../database-context';
import { PropertyCell } from '../property-cell';
import { cellValue, type Row, shownProperties } from '../rows';

type Props = { row: Row; inline?: boolean; showEmpty?: boolean };

/** Kartadagi ustunlar. Bo'shlari faqat karta tahrirlanayotganda ko'rinadi. */
export function CardProperties({ row, inline = false, showEmpty = false }: Props) {
  const { properties, view } = useDatabaseContext();
  const isEditable = can(row.page, 'content');
  const items = shownProperties(properties, view)
    .map((property) => ({ property, isEmpty: cellValue(property, row) === undefined }))
    .filter(
      ({ property, isEmpty }) =>
        !isEmpty || property.type === 'checkbox' || (showEmpty && isEditable),
    );
  if (items.length === 0) return null;
  return (
    <div
      className={cn(
        'flex min-w-0',
        inline
          ? 'text-muted-foreground ml-auto items-center gap-1 overflow-hidden'
          : 'flex-col items-start gap-0.5 pt-1',
      )}
    >
      {items.map(({ property, isEmpty }) => {
        const isCheckbox = property.type === 'checkbox';
        return (
          <div
            key={property.id}
            title={property.name}
            className={cn(
              'pointer-events-auto relative -mx-1 flex max-w-full items-center rounded-sm [&>*]:min-w-0 [&_[data-cell]]:min-h-6 [&_[data-cell]]:rounded-sm [&_[data-cell]]:px-1 [&_[data-cell]]:py-0.5',
              inline && 'mx-0 max-w-48 shrink-0',
              isCheckbox && '[&_[data-cell]]:w-auto',
              isEmpty && !isCheckbox && 'min-w-28',
            )}
          >
            <PropertyCell
              property={property}
              row={row}
              wrap={!inline && view.wrapped.includes(TITLE_ID)}
            />
            {isCheckbox && <span className="truncate pr-1 text-sm">{property.name}</span>}
            {isEmpty && !isCheckbox && (
              <span className="text-muted-foreground pointer-events-none absolute left-1 text-sm opacity-60">
                {property.name}
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}
