import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';

/** Kalendar va vaqt chizig'idagi "‹ Today ›". `step`: -1 oldingi, 1 keyingi, 0 bugun. */
export function DateNav({ unit, onGo }: { unit: string; onGo: (step: -1 | 0 | 1) => void }) {
  return (
    <span className="flex shrink-0 items-center">
      <Button variant="ghost" size="icon" aria-label={`Previous ${unit}`} onClick={() => onGo(-1)}>
        <ChevronLeft />
      </Button>
      <Button variant="ghost" className="px-1.5 text-sm font-normal" onClick={() => onGo(0)}>
        Today
      </Button>
      <Button variant="ghost" size="icon" aria-label={`Next ${unit}`} onClick={() => onGo(1)}>
        <ChevronRight />
      </Button>
    </span>
  );
}
