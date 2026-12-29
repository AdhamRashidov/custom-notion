'use client';

import type { OPEN_MODES, PageDto, Property } from '@nova/shared';
import { ArrowUpDown, ListFilter, Search, X } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { ErrorState } from '@/components/error-state';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { PageCover } from '@/features/pages/page-cover';
import { PageHeader } from '@/features/pages/page-header';
import { can } from '@/features/pages/page-permissions';
import { pageHref } from '@/lib/routes';
import { cn } from '@/lib/utils';
import { DatabaseProvider, useDatabaseContext } from './database-context';
import { useToday } from '@/hooks/use-now';
import { toLocalDay } from './dates';
import { todayValue } from './use-schedule';
import { FilterBar, SORT_CHIP } from './filter-bar';
import { LAYOUTS, type LayoutProps, type NewRow } from './layouts';
import { newFilter } from './operators';
import { PropertyPicker } from './property-picker';
import { queryRows, valuesForNewRow } from './query';
import { RowPeek } from './row-peek';
import { TITLE_PROPERTY } from './rows';
import { useFreshPreviews } from './card/use-previews';
import { useCreateRow, useDatabase } from './use-database';
import { ViewSettings } from './view-settings';
import { ViewTabs } from './view-tabs';

type OpenMode = (typeof OPEN_MODES)[number];
type Props = { page: PageDto; pages: PageDto[] };

/** Muqova chetdan chetgacha turadi: oynaning ichki chekkasini qoplaydi. */
const COVER_BLEED = '-mx-6 -mt-9 mb-9 sm:-mx-24';

export function DatabaseView({ page, pages }: Props) {
  const { data, error, refetch } = useDatabase(page.id);
  if (!data) {
    return (
      <div className={cn('flex-1 overflow-y-auto px-6 sm:px-24', page.cover ? 'pt-9' : 'pt-20')}>
        <PageCover page={page} className={COVER_BLEED} />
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
  const { properties, view, rows, people, actions, canEdit } = useDatabaseContext();
  const canAddRow = can(page, 'content');
  const [search, setSearch] = useState<string | null>(null);
  const [openChip, setOpenChip] = useState<string | null>(null);
  const [opened, setOpened] = useState<{ id: string; mode: OpenMode } | null>(null);
  const [newRow, setNewRow] = useState<(NewRow & { query: string }) | null>(null);
  // Yangi qator filtrga tushmasa ham ko'rinib turadi, filtr yoki qidiruv o'zgarguncha
  const query = JSON.stringify([search, view.id, view.filters]);
  const router = useRouter();
  const create = useCreateRow(page);

  const today = toLocalDay(useToday());
  const visible = queryRows({
    rows,
    properties,
    view,
    search: search ?? '',
    today,
    people,
    keepId: newRow?.query === query ? newRow.id : undefined,
  });
  const openRow = rows.find((row) => row.page.id === opened?.id)?.page;
  useFreshPreviews(openRow?.id);
  const { Component: Layout } = LAYOUTS[view.layout];

  const showRow = (row: PageDto, mode: OpenMode = view.openIn) => {
    if (mode === 'full') router.push(pageHref(row));
    else setOpened({ id: row.id, mode });
  };

  const addRow: LayoutProps['onAddRow'] = ({ values, atStart = false, open = false } = {}) => {
    if (create.isPending) return;
    create.mutate(
      {
        atStart,
        values: { ...valuesForNewRow(view.filters, properties, today, people), ...values },
      },
      {
        onSuccess: (row) => {
          setNewRow({ id: row.id, isNaming: !open, query });
          if (open) showRow(row);
        },
      },
    );
  };
  const addFilter = (property: Property) => {
    const filter = newFilter(property);
    actions.configureView({ filters: [...view.filters, filter] });
    setOpenChip(filter.id);
  };
  const columns = [TITLE_PROPERTY, ...properties];

  return (
    <div className="flex min-h-0 flex-1">
      <div className="min-w-0 flex-1 overflow-y-auto px-6 pb-[20vh] sm:px-24">
        {/* Chekka oynaning o'zida bo'lsa, yopishgan sarlavhalar ham shuncha pastda qolardi */}
        <div className={page.cover ? 'pt-9' : 'pt-12'}>
          <PageCover page={page} className={COVER_BLEED} />
          <PageHeader page={page} />
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-1">
          <ViewTabs />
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
            <Button
              disabled={create.isPending}
              onClick={() =>
                addRow({
                  atStart: true,
                  open: view.layout !== 'table',
                  values: todayValue(view, properties, today),
                })
              }
            >
              New
            </Button>
          )}
        </div>
        {canEdit && (
          <FilterBar openChip={openChip} onOpenChip={setOpenChip} onAddFilter={addFilter} />
        )}
        <div className="mt-2">
          <Layout
            key={view.id}
            rows={visible}
            today={today}
            newRow={newRow}
            onRowNamed={() => setNewRow((row) => row && { ...row, isNaming: false })}
            openRowId={openRow?.id ?? null}
            onOpenRow={(id, mode) => showRow(rows.find((row) => row.page.id === id)!.page, mode)}
            onFilterAdded={setOpenChip}
            onAddRow={canAddRow ? addRow : undefined}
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
      {opened && openRow && (
        <RowPeek page={openRow} pages={pages} mode={opened.mode} onClose={() => setOpened(null)} />
      )}
    </div>
  );
}
