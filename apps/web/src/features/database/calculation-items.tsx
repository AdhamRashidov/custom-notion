'use client';

import type { Calculation, Property } from '@nova/shared';
import {
  DropdownMenuCheckboxItem,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
} from '@/components/ui/dropdown-menu';
import { CALCULATION_NAMES, calculationsFor } from './calculate';
import { useDatabaseContext } from './database-context';

/** Ustun ostidagi menyuda ham, ustun sarlavhasining menyusida ham. */
export function CalculationItems({ property }: { property: Property }) {
  const { view, actions } = useDatabaseContext();
  const current = view.calculations[property.id];
  const set = (kind: Calculation | null) =>
    actions.configureView({ calculations: { [property.id]: kind } });
  return (
    <>
      <DropdownMenuCheckboxItem checked={!current} onSelect={() => set(null)}>
        None
      </DropdownMenuCheckboxItem>
      {calculationsFor(property.type).map(([category, kinds]) => (
        <DropdownMenuSub key={category}>
          <DropdownMenuSubTrigger>{category}</DropdownMenuSubTrigger>
          <DropdownMenuSubContent>
            {kinds.map((kind) => (
              <DropdownMenuCheckboxItem
                key={kind}
                checked={current === kind}
                onSelect={() => set(kind)}
              >
                {CALCULATION_NAMES[kind][0]}
              </DropdownMenuCheckboxItem>
            ))}
          </DropdownMenuSubContent>
        </DropdownMenuSub>
      ))}
    </>
  );
}
