'use client';

import type { PageDto } from '@nova/shared';
import { Link2, Pencil, Star, StarOff, Trash2 } from 'lucide-react';
import { useParams, useRouter } from 'next/navigation';
import type { ReactNode } from 'react';
import { toast } from 'sonner';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { ancestorsOf, pageHref } from './page-tree';
import { usePages, useRestorePage, useToggleFavorite, useTrashPage } from './use-pages';

type Props = { page: PageDto; onRename?: () => void; children: ReactNode };

/** Sidebar qatori va yuqori panel uchun umumiy "•••" menyusi. */
export function PageActions({ page, onRename, children }: Props) {
  const router = useRouter();
  const { pageId } = useParams<{ pageId?: string }>();
  const { data: pages = [] } = usePages(page.workspaceId);
  const favorite = useToggleFavorite();
  const trash = useTrashPage();
  const restore = useRestorePage();

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.origin + pageHref(page));
      toast('Copied link to clipboard');
    } catch {
      toast.error("Couldn't copy the link"); // brauzer clipboard'ga ruxsat bermagan
    }
  };

  const moveToTrash = () => {
    const current = pages.find((p) => p.id === pageId);
    const isOpen =
      current && [current, ...ancestorsOf(pages, current)].some((p) => p.id === page.id);
    trash.mutate(page, {
      onSuccess: () => {
        toast('Moved to Trash', { action: { label: 'Undo', onClick: () => restore.mutate(page) } });
        if (isOpen) router.push(`/w/${page.workspaceId}`);
      },
    });
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>{children}</DropdownMenuTrigger>
      <DropdownMenuContent
        align="start"
        className="w-56"
        onCloseAutoFocus={(e) => onRename && e.preventDefault()}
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
          <DropdownMenuItem onSelect={onRename}>
            <Pencil /> Rename
          </DropdownMenuItem>
        )}
        <DropdownMenuItem variant="destructive" onSelect={moveToTrash}>
          <Trash2 /> Move to Trash
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
