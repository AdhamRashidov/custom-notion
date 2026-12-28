'use client';

import type { PageDto } from '@nova/shared';
import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { pageTitle } from './page-tree';
import { useDeletePage } from './use-pages';

/** `children` dialogni ochadigan tugma. O'chirilgach tugma bilan birga dialog ham yo'qoladi. */
export function DeletePageDialog({ page, children }: { page: PageDto; children: ReactNode }) {
  const remove = useDeletePage();
  return (
    <Dialog>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Delete this page permanently?</DialogTitle>
          <DialogDescription className="break-words">
            “{pageTitle(page)}” and every page inside it will be gone. You can’t undo this.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="outline">Cancel</Button>
          </DialogClose>
          <Button
            variant="destructive"
            disabled={remove.isPending}
            onClick={() => remove.mutate(page)}
          >
            Delete permanently
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
