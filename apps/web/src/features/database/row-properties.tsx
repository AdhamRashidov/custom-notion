'use client';

import type { PageDto } from '@nova/shared';
import { Plus } from 'lucide-react';
import { ErrorState } from '@/components/error-state';
import { Skeleton } from '@/components/ui/skeleton';
import { AddProperty } from './add-property';
import { DatabaseProvider, useDatabaseContext } from './database-context';
import { PropertyCell } from './property-cell';
import { PropertyIcon } from './property-types';
import { useDatabase } from './use-database';

type Props = { page: PageDto; database: PageDto; pages: PageDto[] };

/** Qator sahifasining sarlavhasi ostidagi xususiyatlar. */
export function RowProperties({ page, database, pages }: Props) {
  const { data, error, refetch } = useDatabase(database.id);
  if (!data && error) return <ErrorState error={error} onRetry={() => void refetch()} />;
  if (!data) return <Skeleton aria-busy className="my-3 h-9 w-full" />;
  return (
    <DatabaseProvider page={database} data={data} pages={pages}>
      <PropertyList pageId={page.id} />
    </DatabaseProvider>
  );
}

function PropertyList({ pageId }: { pageId: string }) {
  const { properties, rows, canEdit } = useDatabaseContext();
  const row = rows.find((r) => r.page.id === pageId);
  if (!row) return null;
  return (
    <div className="mt-3 border-b pb-3">
      <dl>
        {properties.map((property) => (
          <div key={property.id} className="flex">
            <dt className="text-muted-foreground flex h-9 w-40 shrink-0 items-center gap-1.5 text-sm">
              <PropertyIcon type={property.type} />
              <span className="truncate">{property.name}</span>
            </dt>
            <dd className="min-w-0 flex-1 [&_[data-cell]]:rounded-md">
              <PropertyCell property={property} row={row} wrap />
            </dd>
          </div>
        ))}
      </dl>
      {canEdit && (
        <AddProperty>
          <button
            type="button"
            className="text-muted-foreground hover:bg-accent flex h-8 items-center gap-1.5 rounded-md pr-2 text-sm"
          >
            <Plus className="size-4" /> Add a property
          </button>
        </AddProperty>
      )}
    </div>
  );
}
