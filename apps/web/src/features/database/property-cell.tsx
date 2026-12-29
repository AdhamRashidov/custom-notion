'use client';

import {
  hasOptions,
  isComplete,
  isComputed,
  parseNumber,
  type Property,
  type PropertyValue,
  statusForCheck,
} from '@nova/shared';
import { ArrowUpRight } from 'lucide-react';
import { type ReactNode, type RefObject, useRef, useState } from 'react';
import { toast } from 'sonner';
import { Popover, PopoverAnchor, PopoverContent } from '@/components/ui/popover';
import { can } from '@/features/pages/page-permissions';
import { cn } from '@/lib/utils';
import { CheckMark } from './check-mark';
import { useDatabaseContext } from './database-context';
import { FilesCell } from './files/files-cell';
import { DateEditor } from './date-editor';
import { OptionPicker } from './option-picker';
import { PersonEditor } from './person-picker';
import { cellValue, type Row } from './rows';
import { TextEditor } from './text-editor';
import { linkOf, ValueDisplay } from './value-display';

const CELL =
  'hover:bg-accent/60 focus-visible:ring-ring flex min-h-9 w-full items-start px-2 py-2 text-left text-sm leading-5 outline-none focus-visible:ring-2 focus-visible:ring-inset';

type CellProps = {
  /** Nima tahrirlanayotgani (ekran o'quvchi uchun) */
  label: string;
  display: ReactNode;
  editor: (close: () => void) => ReactNode;
  editorClassName?: string;
  defaultOpen?: boolean;
  onClose?: () => void;
};

/**
 * Bosilganda ustida tahrirlagich ochiladigan katak. Oyna faqat ochilganda yaratiladi: jadvalda
 * yuzlab katak bor.
 */
export function EditableCell({
  label,
  display,
  editor,
  editorClassName,
  defaultOpen = false,
  onClose,
}: CellProps) {
  const [open, setOpen] = useState(defaultOpen);
  const cell = useRef<HTMLButtonElement>(null);
  const close = () => {
    setOpen(false);
    onClose?.();
  };
  return (
    <>
      <button
        ref={cell}
        type="button"
        data-cell
        aria-label={label}
        aria-haspopup="dialog"
        aria-expanded={open}
        className={CELL}
        onClick={() => setOpen(true)}
      >
        {display}
      </button>
      {open && (
        <Popover open onOpenChange={close}>
          <PopoverAnchor virtualRef={cell as RefObject<HTMLButtonElement>} />
          <PopoverContent
            align="start"
            sideOffset={-36}
            className={cn('w-72 gap-0 rounded-md p-0', editorClassName)}
            onCloseAutoFocus={(event) => {
              event.preventDefault();
              cell.current?.focus();
            }}
          >
            {editor(close)}
          </PopoverContent>
        </Popover>
      )}
    </>
  );
}

/** Tahrirlanmaydi, lekin strelkalar undan ham o'tadi. */
export function ReadOnlyCell({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div data-cell tabIndex={0} aria-label={label} className={cn(CELL, 'hover:bg-transparent')}>
      {children}
    </div>
  );
}

const TEXT_INPUT = {
  text: 'text',
  number: 'decimal',
  url: 'url',
  email: 'email',
  phone: 'tel',
} as const;

function parseInput(property: Property, text: string): PropertyValue | null | undefined {
  if (!text.trim()) return null;
  return property.type === 'number' ? parseNumber(text) : text;
}

type Props = { property: Property; row: Row; wrap?: boolean };

/** Jadvalda ham, ochilgan qatorning xususiyatlarida ham ishlatiladi. */
export function PropertyCell({ property, row, wrap = false }: Props) {
  const { actions } = useDatabaseContext();
  const { page } = row;
  const value = cellValue(property, row);
  const label = `${property.name} of ${page.title || 'New page'}`;
  const save = (next: PropertyValue | null) => actions.setValue(page, property.id, next);

  const isReadOnly = isComputed(property.type) || !can(page, 'content');

  if (property.type === 'checkbox') {
    return (
      <CheckboxCell label={label} checked={value === true} disabled={isReadOnly} onChange={save} />
    );
  }

  if (property.type === 'status' && property.showAs === 'checkbox') {
    return (
      <CheckboxCell
        label={label}
        checked={isComplete(property, value)}
        disabled={isReadOnly}
        onChange={(isChecked) => save(statusForCheck(property, isChecked) ?? null)}
      />
    );
  }

  if (property.type === 'files') return <FilesCell property={property} row={row} wrap={wrap} />;

  const display = <ValueDisplay property={property} value={value} wrap={wrap} />;
  if (!isReadOnly && (hasOptions(property.type) || property.type === 'date')) {
    return (
      <EditableCell
        label={label}
        display={display}
        editor={(close) =>
          property.type === 'date' ? (
            <DateEditor property={property} value={value} onChange={save} />
          ) : (
            <OptionPicker property={property} value={value} onChange={save} onClose={close} />
          )
        }
      />
    );
  }

  if (!isReadOnly && property.type === 'person') {
    return (
      <EditableCell
        label={label}
        display={display}
        editor={() => (
          <PersonEditor
            pageId={page.id}
            value={value}
            onChange={(ids, people) => actions.setValue(page, property.id, ids, people)}
          />
        )}
      />
    );
  }

  const href = linkOf(property, value);
  return (
    <div className="group/cell relative">
      {isReadOnly ? (
        <ReadOnlyCell label={label}>{display}</ReadOnlyCell>
      ) : (
        <EditableCell
          label={label}
          display={display}
          editor={(close) => (
            <TextEditor
              label={label}
              initial={value === undefined ? '' : String(value)}
              maxLength={property.type === 'text' ? 2000 : 500}
              inputMode={TEXT_INPUT[property.type as keyof typeof TEXT_INPUT]}
              onClose={close}
              onSave={(text) => {
                const next = parseInput(property, text);
                if (next === undefined) toast.error(`“${text}” is not a number`);
                else save(next);
              }}
            />
          )}
        />
      )}
      {href && (
        <a
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Open ${String(value)}`}
          className="bg-background hover:bg-secondary absolute top-1.5 right-1.5 hidden rounded-sm border p-0.5 group-focus-within/cell:block group-hover/cell:block [@media(hover:none)]:block"
        >
          <ArrowUpRight className="size-4" />
        </a>
      )}
    </div>
  );
}

type CheckboxProps = {
  label: string;
  checked: boolean;
  disabled: boolean;
  onChange: (checked: boolean) => void;
};

function CheckboxCell({ label, checked, disabled, onChange }: CheckboxProps) {
  return (
    <button
      type="button"
      data-cell
      role="checkbox"
      aria-checked={checked}
      aria-disabled={disabled}
      aria-label={label}
      className={CELL}
      onClick={disabled ? undefined : () => onChange(!checked)}
    >
      <CheckMark checked={checked} />
    </button>
  );
}
