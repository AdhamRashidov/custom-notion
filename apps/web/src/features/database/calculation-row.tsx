'use client';

import type { Calculation, Property } from '@nova/shared';
import { ChevronDown } from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';
import { calculate, CALCULATION_NAMES } from './calculate';
import { CalculationItems } from './calculation-items';
import { useDatabaseContext } from './database-context';
import type { Row } from './rows';

type Props = { columns: Property[]; rows: Row[]; widthOf: (id: string) => number };

const CELL = 'flex h-8 w-full items-center justify-end gap-1 px-2 text-sm';

/** Ustunlar ostidagi hisoblar; ko'rinayotgan emas, guruhdagi hamma qator bo'yicha. */
export function CalculationRow({ columns, rows, widthOf }: Props) {
  const { view, canEdit } = useDatabaseContext();
  const isUsed = columns.some(({ id }) => view.calculations[id]);
  if (!canEdit && !isUsed) return null;
  return (
    <div role="group" aria-label="Calculations" className="group/footer ml-6 flex sm:ml-11">
      {columns.map((property) => {
        const kind = view.calculations[property.id];
        const result = kind && <Result kind={kind} property={property} rows={rows} />;
        return (
          <div key={property.id} className="shrink-0" style={{ width: widthOf(property.id) }}>
            {canEdit ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    aria-label={`Calculate ${property.name}`}
                    className={cn(
                      CELL,
                      'hover:bg-accent text-muted-foreground',
                      !kind &&
                        'opacity-0 group-hover/footer:opacity-100 focus-visible:opacity-100 aria-expanded:opacity-100',
                    )}
                  >
                    {result ?? (
                      <>
                        Calculate <ChevronDown className="size-3.5" />
                      </>
                    )}
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-44">
                  <CalculationItems property={property} />
                </DropdownMenuContent>
              </DropdownMenu>
            ) : (
              <div className={CELL}>{result}</div>
            )}
          </div>
        );
      })}
    </div>
  );
}

type ResultProps = { kind: Calculation; property: Property; rows: Row[] };

function Result({ kind, property, rows }: ResultProps) {
  return (
    <span className="flex min-w-0 items-baseline gap-1.5">
      <span className="text-muted-foreground truncate text-[10px] tracking-wide uppercase">
        {CALCULATION_NAMES[kind][1]}
      </span>
      <span className="text-foreground truncate">{calculate(kind, property, rows)}</span>
    </span>
  );
}
