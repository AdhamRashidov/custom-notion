'use client';

import type { PageDto, Property } from '@nova/shared';
import { ArrowUpDown, ListFilter, Search, Table2, X } from 'lucide-react';
import { useState } from 'react';
import { ErrorState } from '@/components/error-state';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { PageHeader } from '@/features/pages/page-header';
import { can } from '@/features/pages/page-permissions';
import { DatabaseProvider, useDatabaseContext } from './database-context';
import { toLocalDay } from './dates';
import { FilterBar, SORT_CHIP } from './filter-bar';
import { newFilter } from './operators';
import { PropertyPicker } from './property-picker';
import { queryRows, valuesForNewRow } from './query';
import { RowPeek } from './row-peek';
import { TITLE_PROPERTY } from './rows';
import { type NewRow, TableView } from './table-view';
import { useCreateRow, useDatabase } from './use-database';
import { ViewSettings } from './view-settings';

type Props = { page: PageDto; pages: PageDto[] };

export function DatabaseView({ page, pages }: Props) {
  const { data, error, refetch } = useDatabase(page.id);
  if (!data) {
    return (
      <div className="flex-1 overflow-y-auto px-6 pt-20 sm:px-24">
        <PageHeader page={page} />
        {error ? (
          <ErrorState error={error} onRetry={() => void refetch()} />
        ) : (
          <div aria-busy className="mt-6 space-y-2">
            <Skeleton className="h-9 w-full" />
            <Skeleton className="h-9 w-full" />
            <Skeleton className="h-9 w-full" />
          </div>
        )}
      </div>
    );
  }
  return (
    <DatabaseProvider page={page} data={data} pages={pages}>
      <DatabaseContent page={page} pages={pages} />
    </DatabaseProvider>
  );
}

function DatabaseContent({ page, pages }: Props) {
  const { properties, view, rows, actions, canEdit } = useDatabaseContext();
  const canAddRow = can(page, 'content');
  const [search, setSearch] = useState<string | null>(null);
  const [openChip, setOpenChip] = useState<string | null>(null);
  const [openRowId, setOpenRowId] = useState<string | null>(null);
  const [newRow, setNewRow] = useState<(NewRow & { query: string }) | null>(null);
  // Yangi qator filtrga tushmasa ham ko'rinib turadi, filtr yoki qidiruv o'zgarguncha
  const query = JSON.stringify([search, view.filters]);
  const create = useCreateRow(page, ({ id }) => setNewRow({ id, isNaming: true, query }));

  const today = toLocalDay(new Date());
  const visible = queryRows({
    rows,
    properties,
    view,
    search: search ?? '',
    today,
    keepId: newRow?.query === query ? newRow.id : undefined,
  });
  const openRow = rows.find((row) => row.page.id === openRowId)?.page;

  const addRow = (atStart: boolean) => {
    if (create.isPending) return;
    create.mutate({ atStart, values: valuesForNewRow(view.filters, properties, today) });
  };
  const addFilter = (property: Property) => {
    const filter = newFilter(property);
    actions.configureView({ filters: [...view.filters, filter] });
    setOpenChip(filter.id);
  };
  const columns = [TITLE_PROPERTY, ...properties];

  return (
    <div className="flex min-h-0 flex-1">
      <div className="min-w-0 flex-1 overflow-y-auto px-6 pt-12 pb-[20vh] sm:px-24">
        <PageHeader page={page} />
        <div className="mt-3 flex flex-wrap items-center gap-1">
          <h2 className="bg-accent flex h-7 min-w-0 items-center gap-1.5 rounded-full px-3 text-sm font-medium">
            <Table2 className="size-4 shrink-0" />
            <span className="truncate">{view.name}</span>
          </h2>
          <span className="flex-1" />
          {canEdit && (
            <>
              <PropertyPicker title="Filter by" properties={columns} onPick={addFilter}>
                <Button variant="ghost" size="icon" aria-label="Filter">
                  <ListFilter className={view.filters.length ? 'text-primary' : ''} />
                </Button>
              </PropertyPicker>
              <PropertyPicker
                title="Sort by"
                properties={columns.filter(
                  ({ id }) => !view.sorts.some((s) => s.propertyId === id),
                )}
                onPick={({ id }) => {
                  actions.configureView({
                    sorts: [...view.sorts, { propertyId: id, direction: 'ascending' }],
                  });
                  setOpenChip(SORT_CHIP);
                }}
              >
                <Button variant="ghost" size="icon" aria-label="Sort">
                  <ArrowUpDown className={view.sorts.length ? 'text-primary' : ''} />
                </Button>
              </PropertyPicker>
            </>
          )}
          {search === null ? (
            <Button variant="ghost" size="icon" aria-label="Search" onClick={() => setSearch('')}>
              <Search />
            </Button>
          ) : (
            <span className="flex items-center">
              <Input
                autoFocus
                aria-label="Search this database"
                placeholder="Type to search…"
                className="w-40"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key !== 'Escape') return;
                  event.preventDefault(); // yon oyna ochiq qoladi
                  setSearch(null);
                }}
              />
              <Button
                variant="ghost"
                size="icon"
                aria-label="Close search"
                onClick={() => setSearch(null)}
              >
                <X />
              </Button>
            </span>
          )}
          {canEdit && <ViewSettings onAddFilter={addFilter} />}
          {canAddRow && (
            <Button disabled={create.isPending} onClick={() => addRow(true)}>
              New
            </Button>
          )}
        </div>
        {canEdit && (
          <FilterBar openChip={openChip} onOpenChip={setOpenChip} onAddFilter={addFilter} />
        )}
        <div className="mt-2">
          <TableView
            workspaceId={page.workspaceId}
            rows={visible}
            newRow={newRow}
            onRowNamed={() => setNewRow((row) => row && { ...row, isNaming: false })}
            openRowId={openRow?.id ?? null}
            onOpenRow={setOpenRowId}
            onFilterAdded={setOpenChip}
            onAddRow={canAddRow ? () => addRow(false) : undefined}
          />
        </div>
        {visible.length === 0 && (
          <div className="text-muted-foreground flex flex-col items-center gap-2 py-2 text-sm">
            {rows.length === 0 ? 'This database is empty' : 'No pages match the filters or search'}
            {canEdit && rows.length > 0 && view.filters[0] && (
              <Button variant="outline" onClick={() => setOpenChip(view.filters[0]!.id)}>
                Edit filters
              </Button>
            )}
          </div>
        )}
      </div>
      {openRow && <RowPeek page={openRow} pages={pages} onClose={() => setOpenRowId(null)} />}
    </div>
  );
}
