'use client';

import { allows } from '@nova/shared';
import { Trash2, Undo2 } from 'lucide-react';
import Link from 'next/link';
import { type ReactNode, useState } from 'react';
import { ErrorState } from '@/components/error-state';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Skeleton } from '@/components/ui/skeleton';
import { DeletePageDialog } from '@/features/pages/delete-page-dialog';
import { PageIcon } from '@/features/pages/page-icon';
import { pageTitle } from '@/features/pages/page-tree';
import { useRestorePage, useTrash } from '@/features/pages/use-pages';
import { pageHref } from '@/lib/routes';
import { useIsMobile } from './use-is-mobile';

type Props = { workspaceId: string; children: ReactNode };

export function TrashPopover({ workspaceId, children }: Props) {
  const isMobile = useIsMobile();
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState('');
  const { data, error, refetch } = useTrash(workspaceId, open);
  const restore = useRestorePage();
  const query = filter.trim().toLowerCase();
  const pages = data?.filter((p) => pageTitle(p).toLowerCase().includes(query));

  return (
    <Popover open={open} onOpenChange={setOpen} modal={isMobile}>
      <PopoverTrigger asChild>{children}</PopoverTrigger>
      <PopoverContent
        side={isMobile ? 'top' : 'right'}
        align={isMobile ? 'start' : 'end'}
        collisionPadding={8}
        className="h-96 w-96 max-w-[calc(100vw-1rem)] gap-2 p-3"
      >
        <Input
          aria-label="Search pages in Trash"
          placeholder="Search pages in Trash"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        />
        {!data && !error && <Skeleton className="h-7 w-full" />}
        {!data && error && <ErrorState error={error} onRetry={() => void refetch()} />}
        {pages?.length === 0 && (
          <p className="text-muted-foreground m-auto text-sm">
            {data?.length ? 'No results' : 'Trash is empty'}
          </p>
        )}
        <ul className="overflow-y-auto">
          {pages?.map((page) => (
            <li
              key={page.id}
              className="hover:bg-accent flex h-8 items-center gap-2 rounded-md px-2 text-sm"
            >
              <PageIcon page={page} />
              <Link
                href={pageHref(page)}
                onClick={() => setOpen(false)}
                className="min-w-0 flex-1 truncate"
              >
                {pageTitle(page)}
              </Link>
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={`Restore ${pageTitle(page)}`}
                onClick={() => restore.mutate(page)}
              >
                <Undo2 />
              </Button>
              {allows(page.access, 'full') && (
                <DeletePageDialog page={page}>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`Delete ${pageTitle(page)} permanently`}
                  >
                    <Trash2 />
                  </Button>
                </DeletePageDialog>
              )}
            </li>
          ))}
        </ul>
      </PopoverContent>
    </Popover>
  );
}
