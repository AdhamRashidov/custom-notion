'use client';

import type { Property } from '@nova/shared';
import type { ReactNode } from 'react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useAfterClose } from '@/hooks/use-after-close';
import { PropertyIcon } from './property-types';

type Props = {
  title: string;
  properties: Property[];
  onPick: (property: Property) => void;
  children: ReactNode;
};

/** Filtr yoki saralash uchun ustun tanlash. */
export function PropertyPicker({ title, properties, onPick, children }: Props) {
  const { afterClose, onCloseAutoFocus } = useAfterClose();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>{children}</DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-56" onCloseAutoFocus={onCloseAutoFocus}>
        <DropdownMenuLabel>{title}</DropdownMenuLabel>
        {properties.map((property) => (
          <DropdownMenuItem key={property.id} onSelect={() => afterClose(() => onPick(property))}>
            <PropertyIcon type={property.type} />
            <span className="truncate">{property.name}</span>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
