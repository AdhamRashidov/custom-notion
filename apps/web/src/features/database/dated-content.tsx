'use client';

import type { Property, PropertyValue } from '@nova/shared';
import { Square, SquareCheck } from 'lucide-react';
import { PageIcon } from '@/features/pages/page-icon';
import { pageTitle } from '@/features/pages/page-tree';
import { cn } from '@/lib/utils';
import { useDatabaseContext } from './database-context';
import { cellValue, type Row } from './rows';
import { ValueDisplay } from './value-display';

/** Sana kartasining ichi: nomi va ko'rinadigan, to'ldirilgan ustunlari. */
export function DatedContent({ row, isInline = false }: { row: Row; isInline?: boolean }) {
  const { properties, view } = useDatabaseContext();
  const values = properties
    .filter(({ id }) => !view.hidden.includes(id))
    .map((property) => ({ property, value: cellValue(property, row) }))
    .filter(({ value }) => value !== undefined);
  return (
    <span className={cn('flex min-w-0', isInline ? 'items-center gap-2' : 'flex-col gap-0.5')}>
      <span className="flex min-w-0 items-center gap-1 text-sm leading-6 font-semibold">
        {row.page.icon && <PageIcon page={row.page} />}
        <span className={cn('truncate', !row.page.title && 'opacity-40')}>
          {pageTitle(row.page)}
        </span>
      </span>
      {values.map(({ property, value }) => (
        <span key={property.id} className="flex min-w-0 text-xs leading-5">
          <CardValue property={property} value={value} />
        </span>
      ))}
    </span>
  );
}

function CardValue({ property, value }: { property: Property; value: PropertyValue | undefined }) {
  if (property.type !== 'checkbox') {
    return <ValueDisplay property={property} value={value} wrap={false} />;
  }
  const Icon = value ? SquareCheck : Square;
  return (
    <span className="flex min-w-0 items-center gap-1">
      <Icon
        aria-label={value ? 'Checked' : 'Unchecked'}
        className={cn('size-3.5 shrink-0', value && 'text-primary')}
      />
      <span className="truncate">{property.name}</span>
    </span>
  );
}
