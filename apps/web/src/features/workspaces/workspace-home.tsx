'use client';

import { ChevronsRight, Plus } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { ErrorState } from '@/components/error-state';
import { Button } from '@/components/ui/button';
import { childrenOf, pageHref } from '@/features/pages/page-tree';
import { PageSkeleton } from '@/features/pages/page-view';
import { useCreatePage, usePages } from '@/features/pages/use-pages';
import { useUiStore } from '@/lib/ui-store';

/** Birinchi sahifani ochadi; workspace bo'sh bo'lsa sahifa yaratishni taklif qiladi. */
export function WorkspaceHome({ workspaceId }: { workspaceId: string }) {
  const router = useRouter();
  const { sidebarOpen, toggleSidebar } = useUiStore();
  const { data: pages, error, refetch } = usePages(workspaceId);
  const create = useCreatePage(workspaceId);
  const first = pages && childrenOf(pages, null)[0];

  useEffect(() => {
    if (first) router.replace(pageHref(first));
  }, [first, router]);

  if (error) return <ErrorState message={error.message} onRetry={() => void refetch()} />;
  if (!pages || first) return <PageSkeleton />;
  return (
    <>
      {!sidebarOpen && (
        <Button
          variant="ghost"
          size="icon"
          aria-label="Open sidebar"
          className="m-2"
          onClick={toggleSidebar}
        >
          <ChevronsRight />
        </Button>
      )}
      <div className="m-auto flex flex-col items-center gap-3 p-6 text-center">
        <h1 className="text-xl font-semibold">This workspace is empty</h1>
        <p className="text-muted-foreground text-sm">Create a page to start writing.</p>
        <Button
          disabled={create.isPending}
          onClick={() => create.mutate({}, { onSuccess: (page) => router.push(pageHref(page)) })}
        >
          <Plus /> New page
        </Button>
      </div>
    </>
  );
}
