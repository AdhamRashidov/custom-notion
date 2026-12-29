'use client';

import { Plus } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { ErrorState } from '@/components/error-state';
import { Button } from '@/components/ui/button';
import { childrenOf } from '@/features/pages/page-tree';
import { PageSkeleton } from '@/features/pages/page-skeleton';
import { useCreatePage, usePages } from '@/features/pages/use-pages';
import { OpenSidebarButton } from '@/features/sidebar/sidebar-toggle';
import { pageHref } from '@/lib/routes';
import { useWorkspaceRole } from './use-workspaces';

/** Birinchi sahifani ochadi; workspace bo'sh bo'lsa sahifa yaratishni taklif qiladi. */
export function WorkspaceHome({ workspaceId }: { workspaceId: string }) {
  const router = useRouter();
  const { data: pages, error, refetch } = usePages(workspaceId);
  const create = useCreatePage(workspaceId);
  const isGuest = useWorkspaceRole(workspaceId) === 'guest';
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
        <h1 className="text-xl font-semibold">
          {isGuest ? 'Nothing is shared with you here' : 'This workspace is empty'}
        </h1>
        <p className="text-muted-foreground text-sm">
          {isGuest
            ? 'Pages people share with you will show up here.'
            : 'Create a page to start writing.'}
        </p>
        {!isGuest && (
          <Button disabled={create.isPending} onClick={() => create.mutate({})}>
            <Plus /> New page
          </Button>
        )}
      </div>
    </>
  );
}
