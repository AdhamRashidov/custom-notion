'use client';

import type { PageDto } from '@nova/shared';
import { Trash2, Undo2 } from 'lucide-react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { type ReactNode, useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Skeleton } from '@/components/ui/skeleton';
import { PageIcon } from '@/features/pages/page-icon';
import { pageHref, pageTitle } from '@/features/pages/page-tree';
import { useDeletePage, useRestorePage, useTrash } from '@/features/pages/use-pages';

export function TrashPopover({
  workspaceId,
  children,
}: {
  workspaceId: string;
  children: ReactNode;
}) {
  const router = useRouter();
  const { pageId } = useParams<{ pageId?: string }>();
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState('');
  const [doomed, setDoomed] = useState<PageDto | null>(null);
  const trash = useTrash(workspaceId, open);
  const restore = useRestorePage();
  const remove = useDeletePage();
  const query = filter.trim().toLowerCase();
  const pages = trash.data?.filter((p) => pageTitle(p).toLowerCase().includes(query));

  const confirmDelete = (page: PageDto) =>
    remove.mutate(page, {
      onSuccess: () => {
        setDoomed(null);
        if (pageId === page.id) router.push(`/w/${workspaceId}`);
      },
    });

  return (
    <>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>{children}</PopoverTrigger>
        <PopoverContent
          side="right"
          align="end"
          className="flex h-96 w-96 max-w-[90vw] flex-col gap-2 p-3"
        >
          <Input
            aria-label="Search pages in Trash"
            placeholder="Search pages in Trash"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          />
          {trash.isPending && <Skeleton className="h-7 w-full" />}
          {trash.error && <p className="text-destructive text-sm">{trash.error.message}</p>}
          {pages?.length === 0 && (
            <p className="text-muted-foreground m-auto text-sm">No results</p>
          )}
          <ul className="overflow-y-auto">
            {pages?.map((page) => (
              <li
                key={page.id}
                className="hover:bg-accent flex h-8 items-center gap-2 rounded-md px-2 text-sm"
              >
                <PageIcon icon={page.icon} />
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
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`Delete ${pageTitle(page)} permanently`}
                  onClick={() => {
                    setOpen(false);
                    setDoomed(page);
                  }}
                >
                  <Trash2 />
                </Button>
              </li>
            ))}
          </ul>
        </PopoverContent>
      </Popover>
      <Dialog open={doomed !== null} onOpenChange={(next) => !next && setDoomed(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete this page permanently?</DialogTitle>
            <DialogDescription>
              “{doomed && pageTitle(doomed)}” and every page inside it will be gone. You can’t undo
              this.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDoomed(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              disabled={remove.isPending}
              onClick={() => doomed && confirmDelete(doomed)}
            >
              Delete permanently
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
