'use client';

import type { ReactNode } from 'react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useDatabaseContext } from './database-context';
import { PropertyTypeItems } from './property-type-menu';

export function AddProperty({ children }: { children: ReactNode }) {
  const { actions } = useDatabaseContext();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>{children}</DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-56">
        <DropdownMenuLabel>Type</DropdownMenuLabel>
        <PropertyTypeItems onPick={(type) => actions.addProperty({ type })} />
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
