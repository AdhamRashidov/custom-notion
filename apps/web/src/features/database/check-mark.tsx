import { Check } from 'lucide-react';
import { cn } from '@/lib/utils';

export function CheckMark({ checked }: { checked: boolean }) {
  return (
    <span
      className={cn(
        'mt-0.5 grid size-4 shrink-0 place-items-center rounded-[3px] border-[1.5px]',
        checked ? 'bg-primary border-primary text-primary-foreground' : 'border-foreground/60',
      )}
    >
      {checked && <Check className="size-3" strokeWidth={3} />}
    </span>
  );
}
