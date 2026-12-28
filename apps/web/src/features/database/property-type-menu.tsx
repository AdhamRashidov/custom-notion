'use client';

import type { PropertyType } from '@nova/shared';
import type { ComponentProps } from 'react';
import { DropdownMenuItem } from '@/components/ui/dropdown-menu';
import { PROPERTY_TYPE_LIST, PropertyIcon } from './property-types';

/** Yangi ustun qo'shishda ham, turini almashtirishda ham. */
export function PropertyTypeItems({
  onPick,
  ...props
}: { onPick: (type: PropertyType) => void } & Omit<
  ComponentProps<typeof DropdownMenuItem>,
  'onSelect'
>) {
  return PROPERTY_TYPE_LIST.map(([type, label]) => (
    <DropdownMenuItem key={type} {...props} onSelect={() => onPick(type)}>
      <PropertyIcon type={type} /> {label}
    </DropdownMenuItem>
  ));
}
