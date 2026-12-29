'use client';

import type { AccessLevel, PageDto } from '@nova/shared';
import { Check, ChevronDown } from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { levelLabel, levelsFor } from './levels';

type Props = {
  /** Kimning huquqi (ekran o'quvchi uchun) */
  label: string;
  page: PageDto;
  level: AccessLevel;
  disabled?: boolean;
  onChange: (level: AccessLevel) => void;
  onRemove?: () => void;
};

export function AccessMenu({ label, page, level, disabled, onChange, onRemove }: Props) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={`${label}: ${levelLabel(level)}`}
        disabled={disabled}
        className="text-muted-foreground hover:bg-accent flex h-7 shrink-0 items-center gap-1 rounded-md px-1.5 text-sm disabled:opacity-50"
      >
        {levelLabel(level)} <ChevronDown className="size-3.5" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        {levelsFor(page, level).map(({ value, label: name, description }) => (
          <DropdownMenuItem key={value} onSelect={() => value !== level && onChange(value)}>
            <span className="flex-1">
              <span className="block">{name}</span>
              <span className="text-muted-foreground block text-xs">{description}</span>
            </span>
            {value === level && <Check aria-label="Current access" />}
          </DropdownMenuItem>
        ))}
        {onRemove && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" onSelect={onRemove}>
              Remove
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
