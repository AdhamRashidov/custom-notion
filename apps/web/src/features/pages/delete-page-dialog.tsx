'use client';

import type { PageDto } from '@nova/shared';
import type { ReactNode } from 'react';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { pageTitle } from './page-tree';
import { useDeletePage } from './use-pages';

/** `children` dialogni ochadigan tugma. O'chirilgach tugma bilan birga dialog ham yo'qoladi. */
export function DeletePageDialog({ page, children }: { page: PageDto; children: ReactNode }) {
  const remove = useDeletePage();
  return (
    <ConfirmDialog
      title="Delete this page permanently?"
      description={`“${pageTitle(page)}” and every page inside it will be gone. You can’t undo this.`}
      confirmLabel="Delete permanently"
      pending={remove.isPending}
      onConfirm={() => remove.mutate(page)}
    >
      {children}
    </ConfirmDialog>
  );
}
