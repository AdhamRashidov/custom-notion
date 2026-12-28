'use client';

import { Plus } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { ErrorState } from '@/components/error-state';
import { Button } from '@/components/ui/button';
import { childrenOf } from '@/features/pages/page-tree';
import { PageSkeleton } from '@/features/pages/page-view';
import { useCreatePage, usePages } from '@/features/pages/use-pages';
import { OpenSidebarButton } from '@/features/sidebar/sidebar-toggle';
import { pageHref } from '@/lib/routes';

/** Birinchi sahifani ochadi; workspace bo'sh bo'lsa sahifa yaratishni taklif qiladi. */
export function WorkspaceHome({ workspaceId }: { workspaceId: string }) {
  const router = useRouter();
  const { data: pages, error, refetch } = usePages(workspaceId);
  const create = useCreatePage(workspaceId);
  const first = pages && childrenOf(pages, null)[0];

  useEffect(() => {
    if (first) router.replace(pageHref(first));
  }, [first, router]);

  if (!pages && error)
    return (
      <>
        <OpenSidebarButton className="m-2" />
        <ErrorState error={error} onRetry={() => void refetch()} />
      </>
    );
  if (!pages || first) return <PageSkeleton />;
  return (
    <>
      <OpenSidebarButton className="m-2" />
      <div className="m-auto flex flex-col items-center gap-3 p-6 text-center">
        <h1 className="text-xl font-semibold">This workspace is empty</h1>
        <p className="text-muted-foreground text-sm">Create a page to start writing.</p>
        <Button disabled={create.isPending} onClick={() => create.mutate({})}>
          <Plus /> New page
        </Button>
      </div>
    </>
  );
}
