'use client';

import type { PageDto } from '@nova/shared';
import { Link2, Pencil, Star, StarOff, Trash2 } from 'lucide-react';
import { type ReactNode, useRef } from 'react';
import { toast } from 'sonner';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { pageHref } from '@/lib/routes';
import { useToggleFavorite, useTrashPage } from './use-pages';

type Props = { page: PageDto; onRename?: () => void; children: ReactNode };

/** Sidebar qatori va yuqori panel uchun umumiy "•••" menyusi. */
export function PageActions({ page, onRename, children }: Props) {
  const favorite = useToggleFavorite();
  const trash = useTrashPage();
  const renameChosen = useRef(false);

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.origin + pageHref(page));
      toast('Copied link to clipboard');
    } catch {
      toast.error("Couldn't copy the link"); // brauzer clipboard'ga ruxsat bermagan
    }
  };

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
        <DropdownMenuItem onSelect={() => favorite.mutate(page)}>
          {page.isFavorite ? <StarOff /> : <Star />}
          {page.isFavorite ? 'Remove from Favorites' : 'Add to Favorites'}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => void copyLink()}>
          <Link2 /> Copy link
        </DropdownMenuItem>
        {onRename && (
          <DropdownMenuItem onSelect={() => (renameChosen.current = true)}>
            <Pencil /> Rename
          </DropdownMenuItem>
        )}
        <DropdownMenuItem variant="destructive" onSelect={() => trash.mutate(page)}>
          <Trash2 /> Move to Trash
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
