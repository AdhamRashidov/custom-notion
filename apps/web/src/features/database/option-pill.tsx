import type { OptionColor, PropertyOption } from '@nova/shared';
import { cn } from '@/lib/utils';

export const optionBackground = (color: OptionColor) => ({
  backgroundColor: `var(--option-${color})`,
});

/** Status'da nuqta ham bor va burchaklari dumaloqroq. */
export function OptionPill({ option }: { option: PropertyOption }) {
  return (
    <span
      title={option.name}
      style={optionBackground(option.color)}
      className={cn(
        'text-foreground inline-flex h-5 max-w-full items-center gap-1.5 px-1.5 text-sm whitespace-nowrap',
        option.group ? 'rounded-full px-2' : 'rounded-sm',
      )}
    >
      {option.group && (
        <span
          className="size-2 shrink-0 rounded-full"
          style={{ backgroundColor: `var(--option-${option.color}-ink)` }}
        />
      )}
      <span className="truncate">{option.name}</span>
    </span>
  );
}
