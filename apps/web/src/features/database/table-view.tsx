'use client';

import { COLUMN_WIDTH, TITLE_ID } from '@nova/shared';
import { ArrowDown, Plus } from 'lucide-react';
import { type KeyboardEvent, useState } from 'react';
import { can } from '@/features/pages/page-permissions';
import { useReorderPage } from '@/features/pages/use-pages';
import { AddProperty } from './add-property';
import { ColumnHeader } from './column-header';
import { useDatabaseContext } from './database-context';
import { type Row, TITLE_PROPERTY } from './rows';
import { TableRow } from './table-row';
import { useRowDrag } from './use-row-drag';

const PAGE_SIZE = 50;

const FOOTER =
  'text-muted-foreground hover:bg-accent ml-6 flex h-9 w-[calc(100%-1.5rem)] items-center gap-1.5 border-b px-2 text-sm';

const ARROWS: Record<string, [rows: number, columns: number]> = {
  ArrowUp: [-1, 0],
  ArrowDown: [1, 0],
  ArrowLeft: [0, -1],
  ArrowRight: [0, 1],
};

/** Yopiq kataklar orasida strelkalar bilan yurish. */
function moveFocus(event: KeyboardEvent<HTMLElement>) {
  const step = ARROWS[event.key];
  if (!step || !(event.target instanceof HTMLElement) || !event.target.matches('[data-cell]')) {
    return;
  }
  const cell = event.target.closest('[role="cell"]')!;
  const row = cell.parentElement!;
  const rows = [...event.currentTarget.querySelectorAll('[role="row"]:has([data-cell])')];
  const cells = (parent: Element) => [...parent.querySelectorAll('[role="cell"]')];
  const nextRow = rows[rows.indexOf(row) + step[0]];
  const next = nextRow && cells(nextRow)[cells(row).indexOf(cell) + step[1]];
  event.preventDefault();
  next?.querySelector<HTMLElement>('[data-cell]')?.focus();
}

/** Hozirgina yaratilgan qator; `isNaming`: nomi hali yozilyapti */
export type NewRow = { id: string; isNaming: boolean };

type Props = {
  workspaceId: string;
  rows: Row[];
  newRow: NewRow | null;
  onRowNamed: () => void;
  openRowId: string | null;
  onOpenRow: (id: string) => void;
  onFilterAdded: (filterId: string) => void;
  /** Berilmasa qator qo'shib ham, tartiblab ham bo'lmaydi */
  onAddRow?: () => void;
};

export function TableView({
  workspaceId,
  rows,
  newRow,
  onRowNamed,
  openRowId,
  onOpenRow,
  onFilterAdded,
  onAddRow,
}: Props) {
  const { properties, view, actions, canEdit } = useDatabaseContext();
  const reorder = useReorderPage(workspaceId);
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [resizing, setResizing] = useState<{ id: string; width: number } | null>(null);
  // Yangi qator chegaradan pastda bo'lsa ham ko'rinadi: hozir uning nomi yoziladi
  const shown = rows.filter((row, index) => index < limit || row.page.id === newRow?.id);
  const canReorder = onAddRow !== undefined && view.sorts.length === 0;
  const columns = [TITLE_PROPERTY, ...properties.filter((p) => !view.hidden.includes(p.id))];

  const widthOf = (id: string) => {
    if (resizing?.id === id) return resizing.width;
    return view.widths[id] ?? (id === TITLE_ID ? COLUMN_WIDTH.title : COLUMN_WIDTH.other);
  };
  const resize = (id: string) => (width: number, done: boolean) => {
    setResizing(done ? null : { id, width });
    if (done) actions.configureView({ widths: { [id]: width } });
  };
  const { handleProps, rowProps, markerOf } = useRowDrag(
    shown.map((row) => row.page.id),
    (id, afterId) => {
      const page = rows.find((row) => row.page.id === id)?.page;
      if (page) reorder.mutate({ page, afterId });
    },
  );

  return (
    <div className="-ml-6 overflow-x-auto pb-4">
      <div role="table" aria-label={view.name} className="w-max min-w-full" onKeyDown={moveFocus}>
        <div role="row" className="flex h-9 pl-6">
          {columns.map((property) => (
            <div
              key={property.id}
              role="columnheader"
              className="shrink-0 border-y"
              style={{ width: widthOf(property.id) }}
            >
              <ColumnHeader
                property={property}
                onResize={resize(property.id)}
                onFilterAdded={onFilterAdded}
              />
            </div>
          ))}
          {canEdit ? (
            <AddProperty>
              <button
                type="button"
                className="text-muted-foreground hover:bg-accent flex flex-1 items-center gap-1.5 border-y px-2 text-sm whitespace-nowrap"
              >
                <Plus className="size-4" /> Add property
              </button>
            </AddProperty>
          ) : (
            <div className="flex-1 border-y" />
          )}
        </div>
        {shown.map((row) => (
          <TableRow
            key={row.page.id}
            row={row}
            columns={columns}
            widthOf={widthOf}
            isNaming={newRow?.id === row.page.id && newRow.isNaming}
            onNamed={onRowNamed}
            isOpen={openRowId === row.page.id}
            onOpen={() => onOpenRow(row.page.id)}
            marker={markerOf(row.page.id)}
            dropProps={rowProps(row.page.id)}
            handleProps={
              canReorder && can(row.page, 'content') ? handleProps(row.page.id) : undefined
            }
          />
        ))}
        {rows.length > shown.length && (
          <button type="button" className={FOOTER} onClick={() => setLimit(limit + PAGE_SIZE)}>
            <ArrowDown className="size-4" /> Load more ({rows.length - shown.length})
          </button>
        )}
        {onAddRow && (
          <button type="button" className={FOOTER} onClick={onAddRow}>
            <Plus className="size-4" /> New page
          </button>
        )}
      </div>
    </div>
  );
}
