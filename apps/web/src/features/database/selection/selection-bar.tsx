'use client';

import { isComputed, type Property } from '@nova/shared';
import { Trash2, X } from 'lucide-react';
import { can } from '@/features/pages/page-permissions';
import { useTrashPages } from '@/features/pages/use-pages';
import { Context, useDatabaseContext } from '../database-context';
import { PropertyCell } from '../property-cell';
import { PropertyIcon } from '../property-types';
import { cellValue, type Row, shownProperties } from '../rows';

const BUTTON = 'hover:bg-accent flex h-8 shrink-0 items-center gap-1.5 px-2.5 text-sm';

type Props = { rows: Row[]; onClear: () => void };

/** Belgilangan qatorlar ustida ommaviy amallar. */
export function SelectionBar({ rows, onClear }: Props) {
  const { properties, view } = useDatabaseContext();
  const trash = useTrashPages();
  const removable = rows.map(({ page }) => page).filter((page) => can(page, 'edit'));
  // Fayl faqat o'zi yuklangan qatorniki bo'ladi
  const editable = shownProperties(properties, view).filter(
    ({ type }) => !isComputed(type) && type !== 'files',
  );
  return (
    <div className="pointer-events-none sticky top-1 z-20 h-0">
      <div
        role="toolbar"
        aria-label="Selected pages"
        className="bg-popover pointer-events-auto absolute top-0 left-0 flex max-w-full divide-x overflow-hidden rounded-md border shadow-md"
      >
        <button
          type="button"
          aria-label="Clear selection"
          className={`${BUTTON} text-primary font-medium whitespace-nowrap`}
          onClick={onClear}
        >
          {rows.length} selected <X className="size-3.5" />
        </button>
        <div className="flex min-w-0 divide-x overflow-x-auto">
          {editable.map((property) => (
            <BulkCell key={property.id} property={property} rows={rows} />
          ))}
        </div>
        {removable.length > 0 && (
          <button
            type="button"
            aria-label="Delete selected pages"
            className={`${BUTTON} text-destructive`}
            onClick={() => {
              trash(removable);
              onClear();
            }}
          >
            <Trash2 className="size-4" />
          </button>
        )}
      </div>
    </div>
  );
}

/**
 * Oddiy katakning o'zi, faqat yozganini hamma belgilangan qatorga yozadi. Umumiy qiymati bo'lsa
 * tahrirlagich o'shandan boshlaydi.
 */
function BulkCell({ property, rows }: { property: Property; rows: Row[] }) {
  const context = useDatabaseContext();
  const { actions } = context;
  const values = rows.map((row) => cellValue(property, row));
  const [first] = values;
  const isCommon = values.every((value) => JSON.stringify(value) === JSON.stringify(first));
  const row: Row = {
    page: { ...rows[0]!.page, title: `${rows.length} selected` },
    values: isCommon && first !== undefined ? { [property.id]: first } : {},
  };
  const setAll: typeof actions.setValue = (_page, id, value) => {
    const pages = rows.map(({ page }) => page).filter((page) => can(page, 'content'));
    actions.setValues(pages, id, value);
  };
  return (
    <div className="hover:bg-accent relative shrink-0">
      <span className="pointer-events-none flex h-8 items-center gap-1.5 px-2.5 text-sm">
        <PropertyIcon type={property.type} />
        <span className="max-w-32 truncate">{property.name}</span>
      </span>
      <div className="absolute inset-0 [&_[data-cell]]:h-8 [&_[data-cell]]:min-h-0 [&_[data-cell]>*]:invisible [&_a]:hidden">
        <Context value={{ ...context, actions: { ...actions, setValue: setAll } }}>
          <PropertyCell property={property} row={row} />
        </Context>
      </div>
    </div>
  );
}
