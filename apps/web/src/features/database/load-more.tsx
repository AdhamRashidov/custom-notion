import { ArrowDown } from 'lucide-react';
import { cn } from '@/lib/utils';

type Props = { rest: number; onClick: () => void; className?: string };

/** `rest`: hali ko'rinmagan qatorlar soni. */
export function LoadMore({ rest, onClick, className }: Props) {
  if (rest === 0) return null;
  return (
    <button
      type="button"
      className={cn(
        'text-muted-foreground hover:bg-accent flex h-9 w-full items-center gap-1.5 px-2 text-sm',
        className,
      )}
      onClick={onClick}
    >
      <ArrowDown className="size-4" /> Load more ({rest})
    </button>
  );
}
