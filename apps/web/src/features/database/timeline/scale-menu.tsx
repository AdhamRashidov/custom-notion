'use client';

import type { ViewSettings } from '@nova/shared';
import { ChevronDown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { SCALE_OPTIONS } from './scales';

type Scale = ViewSettings['timelineScale'];
type Props = { scale: Scale; onChange: (scale: Scale) => void };

export function ScaleMenu({ scale, onChange }: Props) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" className="text-sm font-normal" aria-label="Timeline scale">
          {SCALE_OPTIONS.find(([id]) => id === scale)?.[1]} <ChevronDown />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-36">
        <DropdownMenuRadioGroup value={scale} onValueChange={(next) => onChange(next as Scale)}>
          {SCALE_OPTIONS.map(([id, name]) => (
            <DropdownMenuRadioItem key={id} value={id}>
              {name}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
