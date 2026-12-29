'use client';

import type { PageDto } from '@nova/shared';
import { Copy, CornerUpRight, Link2, Pencil, Trash2 } from 'lucide-react';
import { type ReactNode, useState } from 'react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuShortcut,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useAfterClose } from '@/hooks/use-after-close';
import { copyLink } from '@/lib/copy-link';
import { pageHref } from '@/lib/routes';
import { MovePageDialog } from './move-page-dialog';
import { can, canRename } from './page-permissions';
import { isDuplicateKey } from './duplicate-key';
import { useCanDuplicate } from './use-can-duplicate';
import { useCanMove } from './use-can-move';
import { useDuplicatePage, useTrashPage } from './use-pages';

type Props = { page: PageDto; onRename?: () => void; children: ReactNode };

/** Sidebar qatori va yuqori panel uchun umumiy "•••" menyusi. */
export function PageActions({ page, onRename, children }: Props) {
  const trash = useTrashPage();
  const duplicate = useDuplicatePage();
  const canMove = useCanMove(page);
  const canDuplicate = useCanDuplicate(page);
  const [open, setOpen] = useState(false);
  const [moving, setMoving] = useState(false);
  const { afterClose, onCloseAutoFocus } = useAfterClose();

  return (
    <>
      <DropdownMenu open={open} onOpenChange={setOpen}>
        <DropdownMenuTrigger asChild>{children}</DropdownMenuTrigger>
        <DropdownMenuContent
          align="start"
          className="w-56"
          onCloseAutoFocus={onCloseAutoFocus}
          onKeyDown={(event) => {
            if (!canDuplicate || !isDuplicateKey(event)) return;
            event.preventDefault();
            setOpen(false);
            duplicate.mutate(page);
          }}
        >
          <DropdownMenuItem onSelect={() => void copyLink(pageHref(page))}>
            <Link2 /> Copy link
          </DropdownMenuItem>
          {canDuplicate && (
            <DropdownMenuItem onSelect={() => duplicate.mutate(page)}>
              <Copy /> Duplicate
              <DropdownMenuShortcut>⌘D</DropdownMenuShortcut>
            </DropdownMenuItem>
          )}
          {onRename && canRename(page) && (
            <DropdownMenuItem onSelect={() => afterClose(onRename)}>
              <Pencil /> Rename
            </DropdownMenuItem>
          )}
          {canMove && (
            <DropdownMenuItem onSelect={() => afterClose(() => setMoving(true))}>
              <CornerUpRight /> Move to
            </DropdownMenuItem>
          )}
          {can(page, 'edit') && (
            <DropdownMenuItem variant="destructive" onSelect={() => trash.mutate(page)}>
              <Trash2 /> Move to Trash
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
      <MovePageDialog page={page} open={moving} onOpenChange={setMoving} />
    </>
  );
}
