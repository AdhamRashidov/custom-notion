'use client';

import { PAGE_TITLE_MAX, type PageDto, type Property, TITLE_ID } from '@nova/shared';
import { GripVertical, MoreHorizontal, PanelRight } from 'lucide-react';
import type { ComponentProps } from 'react';
import { Button } from '@/components/ui/button';
import { PageActions } from '@/features/pages/page-actions';
import { PageIcon } from '@/features/pages/page-icon';
import { canRename } from '@/features/pages/page-permissions';
import { pageTitle } from '@/features/pages/page-tree';
import { isDuplicateKey } from '@/features/pages/duplicate-key';
import { useCanDuplicate } from '@/features/pages/use-can-duplicate';
import { useDuplicatePage, useUpdatePage } from '@/features/pages/use-pages';
import { cn } from '@/lib/utils';
import { useDatabaseContext } from './database-context';
import { EditableCell, PropertyCell, ReadOnlyCell } from './property-cell';
import type { Row } from './rows';
import { TextEditor } from './text-editor';

type Props = {
  row: Row;
  columns: Property[];
  widthOf: (id: string) => number;
  /** Hozirgina yaratilgan qatorning nomi darhol yoziladi */
  isNaming: boolean;
  onNamed: () => void;
  isOpen: boolean;
  onOpen: () => void;
  marker?: 'before' | 'after';
  dropProps: ComponentProps<'div'>;
  /** Saralangan ko'rinishda qo'lda tartiblab bo'lmaydi */
  handleProps?: ComponentProps<'button'>;
  isSelected: boolean;
  /** `extend`: Shift bosilgan. O'zgartira olmaydigan odamda bo'lmaydi */
  onSelect?: (extend: boolean) => void;
};

export function TableRow({
  row,
  columns,
  widthOf,
  isNaming,
  onNamed,
  isOpen,
  onOpen,
  marker,
  dropProps,
  handleProps,
  isSelected,
  onSelect,
}: Props) {
  const { view } = useDatabaseContext();
  const { page } = row;
  const duplicate = useDuplicatePage();
  const canDuplicate = useCanDuplicate(page);
  return (
    <div
      role="row"
      className={cn(
        'group/row flex',
        isOpen && 'bg-accent/50',
        isSelected && 'bg-primary/10',
        marker === 'before' && 'shadow-[inset_0_2px_var(--primary)]',
        marker === 'after' && 'shadow-[inset_0_-2px_var(--primary)]',
      )}
      onKeyDown={(event) => {
        // Ochiq tahrirlagich va menyu ham shu yerga ko'tariladi, lekin ularning tugmasi boshqa joyda
        if (!canDuplicate || !isDuplicateKey(event)) return;
        if (event.defaultPrevented || !event.currentTarget.contains(event.target as Node)) return;
        event.preventDefault();
        duplicate.mutate(page);
      }}
      {...dropProps}
    >
      <div
        className={cn(
          'flex w-6 shrink-0 items-start justify-end gap-0.5 pt-2 pr-1.5 opacity-0 group-focus-within/row:opacity-100 group-hover/row:opacity-100 sm:w-11',
          isSelected && 'opacity-100',
        )}
      >
        {handleProps && (
          <button
            type="button"
            aria-label={`Drag ${pageTitle(page)}`}
            className="hover:bg-accent text-muted-foreground cursor-grab rounded-sm py-0.5 max-sm:hidden"
            tabIndex={-1}
            {...handleProps}
          >
            <GripVertical className="size-4" />
          </button>
        )}
        {onSelect && (
          <input
            type="checkbox"
            aria-label={`Select ${pageTitle(page)}`}
            className="accent-primary mt-[3px] size-3.5 shrink-0"
            checked={isSelected}
            onChange={(event) => onSelect((event.nativeEvent as MouseEvent).shiftKey)}
          />
        )}
      </div>
      {columns.map((property) => (
        <div
          key={property.id}
          role="cell"
          className="shrink-0 border-r border-b"
          style={{ width: widthOf(property.id) }}
        >
          {property.id === TITLE_ID ? (
            <TitleCell
              page={page}
              wrap={view.wrapped.includes(TITLE_ID)}
              isNaming={isNaming}
              onNamed={onNamed}
              onOpen={onOpen}
            />
          ) : (
            <PropertyCell property={property} row={row} wrap={view.wrapped.includes(property.id)} />
          )}
        </div>
      ))}
      <div className="flex-1 border-b" />
    </div>
  );
}

type TitleCellProps = { page: PageDto; wrap: boolean; onOpen: () => void } & Pick<
  Props,
  'isNaming' | 'onNamed'
>;

export function TitleCell({ page, wrap, isNaming, onNamed, onOpen }: TitleCellProps) {
  const { edit, save } = useUpdatePage(page);
  const label = `Name of ${pageTitle(page)}`;
  const name = (
    <span className="flex min-w-0 gap-1.5">
      {page.icon && <PageIcon page={page} />}
      <span
        className={cn(
          'font-medium',
          wrap ? 'break-words' : 'truncate',
          !page.title && 'opacity-40',
        )}
      >
        {pageTitle(page)}
      </span>
    </span>
  );
  return (
    <div className="group/title relative">
      {canRename(page) ? (
        <EditableCell
          label={label}
          defaultOpen={isNaming}
          onClose={onNamed}
          display={name}
          editor={(close) => (
            <TextEditor
              label={label}
              initial={page.title}
              maxLength={PAGE_TITLE_MAX}
              onClose={close}
              onSave={(title) => {
                edit({ title: title.replaceAll('\n', ' ') });
                save();
              }}
            />
          )}
        />
      ) : (
        <ReadOnlyCell label={label}>{name}</ReadOnlyCell>
      )}
      <span className="absolute top-1.5 right-1.5 flex gap-1 opacity-0 group-focus-within/title:opacity-100 group-hover/row:opacity-100 has-aria-expanded:opacity-100 [@media(hover:none)]:opacity-100">
        <Button
          variant="outline"
          size="xs"
          className="bg-background text-muted-foreground"
          aria-label={`Open ${pageTitle(page)}`}
          onClick={onOpen}
        >
          <PanelRight /> OPEN
        </Button>
        <PageActions page={page}>
          <Button
            variant="outline"
            size="icon-xs"
            className="bg-background text-muted-foreground"
            aria-label={`Actions for ${pageTitle(page)}`}
          >
            <MoreHorizontal />
          </Button>
        </PageActions>
      </span>
    </div>
  );
}
