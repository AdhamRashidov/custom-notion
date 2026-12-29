'use client';

import type { OPEN_MODES } from '@nova/shared';
import { MoreHorizontal, Pencil } from 'lucide-react';
import { useState } from 'react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { MovePageDialog } from '@/features/pages/move-page-dialog';
import { canRename } from '@/features/pages/page-permissions';
import { pageTitle } from '@/features/pages/page-tree';
import { useAfterClose } from '@/hooks/use-after-close';
import { cn } from '@/lib/utils';
import type { RowMoves } from '../group/use-row-moves';
import type { Row } from '../rows';
import { CardMenu } from './card-menu';

export type OpenRow = (mode?: (typeof OPEN_MODES)[number]) => void;

type Props = {
  row: Row;
  moves?: RowMoves;
  onOpen: OpenRow;
  onEdit: () => void;
  isMenuOpen: boolean;
  onMenuOpenChange: (open: boolean) => void;
  className?: string;
};

const BUTTON = 'hover:bg-accent grid h-6 w-7 place-items-center [&>svg]:size-3.5';

/** Ustiga borilganda o'ngda chiqadigan ikki tugma: joyida tahrirlash va menyu. */
export function CardActions({
  row,
  moves,
  onOpen,
  onEdit,
  isMenuOpen,
  onMenuOpenChange,
  className,
}: Props) {
  const { page } = row;
  const [isMoving, setIsMoving] = useState(false);
  const { afterClose, onCloseAutoFocus } = useAfterClose();
  return (
    <>
      <span
        className={cn(
          'bg-popover text-muted-foreground absolute z-10 flex divide-x overflow-hidden rounded-md border opacity-0 shadow-xs group-focus-within/card:opacity-100 group-hover/card:opacity-100 has-aria-expanded:opacity-100 [@media(hover:none)]:opacity-100',
          className,
        )}
      >
        {canRename(page) && (
          <button
            type="button"
            aria-label={`Edit ${pageTitle(page)}`}
            className={BUTTON}
            onClick={onEdit}
          >
            <Pencil />
          </button>
        )}
        <Popover open={isMenuOpen} onOpenChange={onMenuOpenChange}>
          <PopoverTrigger asChild>
            <button type="button" aria-label={`Actions for ${pageTitle(page)}`} className={BUTTON}>
              <MoreHorizontal />
            </button>
          </PopoverTrigger>
          <PopoverContent
            align="start"
            className="w-66 gap-0 p-0"
            onCloseAutoFocus={onCloseAutoFocus}
          >
            <CardMenu
              row={row}
              moves={moves}
              onOpen={onOpen}
              onMove={() => afterClose(() => setIsMoving(true))}
              onClose={() => onMenuOpenChange(false)}
            />
          </PopoverContent>
        </Popover>
      </span>
      {isMoving && <MovePageDialog page={page} open onOpenChange={setIsMoving} />}
    </>
  );
}
