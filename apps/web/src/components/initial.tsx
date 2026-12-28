import { cn } from '@/lib/utils';

/** Workspace yoki odam belgisi: nomining birinchi harfi. */
export function Initial({ name, className }: { name: string; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        'bg-muted-foreground/20 grid size-5 shrink-0 place-items-center rounded-sm text-xs font-medium',
        className,
      )}
    >
      {/* Emoji ikki belgidan iborat: yarmi kesilmasin */}
      {[...name][0]?.toUpperCase()}
    </span>
  );
}
