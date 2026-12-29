'use client';

import { ArrowLeft, ChevronRight, type LucideIcon } from 'lucide-react';
import type { ComponentProps, ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useIsMobile } from '@/features/sidebar/use-is-mobile';

const ROW =
  'hover:bg-accent disabled:pointer-events-none disabled:opacity-50 flex h-7 w-full items-center gap-2 rounded-md px-2 text-sm';

type RowProps = ComponentProps<'button'> & {
  icon?: LucideIcon;
  label: string;
  value?: string;
};

export function SettingsRow({ icon: Icon, label, value, ...props }: RowProps) {
  return (
    <button type="button" className={ROW} {...props}>
      {Icon && <Icon className="size-4 shrink-0 opacity-60" />}
      <span className="shrink-0">{label}</span>
      <span className="text-muted-foreground ml-auto truncate">{value}</span>
      <ChevronRight className="size-4 shrink-0 opacity-40" />
    </button>
  );
}

type ChoiceProps<T extends string> = {
  label: string;
  value: T | null;
  options: readonly (readonly [value: T, label: string])[];
  disabled?: boolean;
  onChange: (value: T) => void;
};

/** Variantlari yonida (telefonda ostida) ochiladigan sozlama; tanlangani o'ngda yozib turiladi. */
export function ChoiceRow<T extends string>({
  label,
  value,
  options,
  disabled,
  onChange,
}: ChoiceProps<T>) {
  const isMobile = useIsMobile();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <SettingsRow
          label={label}
          value={options.find(([id]) => id === value)?.[1]}
          disabled={disabled}
        />
      </DropdownMenuTrigger>
      <DropdownMenuContent
        side={isMobile ? 'bottom' : 'right'}
        align={isMobile ? 'end' : 'start'}
        className="w-56"
      >
        <DropdownMenuRadioGroup value={value ?? ''} onValueChange={(next) => onChange(next as T)}>
          {options.map(([id, name]) => (
            <DropdownMenuRadioItem key={id} value={id}>
              <span className="truncate">{name}</span>
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

type SwitchProps = {
  label: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (checked: boolean) => void;
};

export function SwitchRow({ label, checked, disabled, onChange }: SwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      className={`${ROW} group justify-between`}
      onClick={() => onChange(!checked)}
    >
      {label}
      <span className="bg-input group-aria-checked:bg-primary flex h-4 w-7 rounded-full p-0.5 transition-colors">
        <span className="bg-background size-3 rounded-full transition-transform group-aria-checked:translate-x-3" />
      </span>
    </button>
  );
}

type SubPanelProps = { title: string; onBack: () => void; children: ReactNode };

export function SubPanel({ title, onBack, children }: SubPanelProps) {
  return (
    <>
      <div className="flex items-center gap-1">
        <Button variant="ghost" size="icon" aria-label="Back" onClick={onBack}>
          <ArrowLeft />
        </Button>
        <h2 className="text-sm font-medium">{title}</h2>
      </div>
      {children}
    </>
  );
}
