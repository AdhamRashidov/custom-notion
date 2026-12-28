import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';

type Props<T extends string> = Omit<ComponentProps<'select'>, 'value' | 'onChange'> & {
  /** Ko'rinmaydigan nom (ekran o'quvchi uchun) */
  label: string;
  value: T;
  options: readonly (readonly [value: T, label: string])[];
  onValueChange: (value: T) => void;
};

/** Brauzerning o'z ro'yxati: klaviatura va telefonda qo'shimcha kodsiz ishlaydi. */
export function SelectField<T extends string>({
  label,
  value,
  options,
  onValueChange,
  className,
  ...props
}: Props<T>) {
  return (
    <select
      aria-label={label}
      value={value}
      className={cn(
        'bg-background hover:bg-accent focus-visible:ring-ring/60 h-7 min-w-0 rounded-md border px-1.5 text-sm outline-none focus-visible:ring-2',
        className,
      )}
      onChange={(event) => onValueChange(event.target.value as T)}
      {...props}
    >
      {options.map(([id, name]) => (
        <option key={id} value={id}>
          {name}
        </option>
      ))}
    </select>
  );
}
