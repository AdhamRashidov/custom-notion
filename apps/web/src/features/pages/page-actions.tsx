'use client';

import type { PageDto } from '@nova/shared';
import { Link2, Pencil, Trash2 } from 'lucide-react';
import { type ReactNode, useRef } from 'react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { copyLink } from '@/lib/copy-link';
import { pageHref } from '@/lib/routes';
import { can, canRename } from './page-permissions';
import { useTrashPage } from './use-pages';

type Props = { page: PageDto; onRename?: () => void; children: ReactNode };

/** Sidebar qatori va yuqori panel uchun umumiy "•••" menyusi. */
export function PageActions({ page, onRename, children }: Props) {
  const trash = useTrashPage();
  const renameChosen = useRef(false);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>{children}</DropdownMenuTrigger>
      <DropdownMenuContent
        align="start"
        className="w-56"
        onCloseAutoFocus={(e) => {
          // Menyu yopilib bo'lgach boshlanadi, aks holda u fokusni inputdan tortib oladi
          if (!renameChosen.current) return;
          renameChosen.current = false;
          e.preventDefault();
          onRename?.();
        }}
      >
        <DropdownMenuItem onSelect={() => void copyLink(pageHref(page))}>
          <Link2 /> Copy link
        </DropdownMenuItem>
        {onRename && canRename(page) && (
          <DropdownMenuItem onSelect={() => (renameChosen.current = true)}>
            <Pencil /> Rename
          </DropdownMenuItem>
        )}
        {can(page, 'edit') && (
          <DropdownMenuItem variant="destructive" onSelect={() => trash.mutate(page)}>
            <Trash2 /> Move to Trash
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
