'use client';

import type { PageDto } from '@nova/shared';
import { MoreHorizontal, Plus, Trash2 } from 'lucide-react';
import { useParams } from 'next/navigation';
import { type ComponentProps, useEffect, useState } from 'react';
import { ErrorState } from '@/components/error-state';
import { Skeleton } from '@/components/ui/skeleton';
import { ancestorsOf, childrenOf } from '@/features/pages/page-tree';
import { useCreatePage, usePages } from '@/features/pages/use-pages';
import { useHotkey } from '@/hooks/use-hotkey';
import { useHydrated } from '@/hooks/use-hydrated';
import { useUiStore } from '@/lib/ui-store';
import { PageRow } from './page-row';
import { SearchDialog } from './search-dialog';
import { SidebarFrame } from './sidebar-frame';
import { CloseSidebarButton, toggleSidebar } from './sidebar-toggle';
import { TrashPopover } from './trash-popover';
import { WorkspaceMenu } from './workspace-menu';

export function Sidebar({ workspaceId }: { workspaceId: string }) {
  const [searching, setSearching] = useState(false);
  const { data: pages, error, refetch } = usePages(workspaceId);
  const create = useCreatePage(workspaceId);
  useHotkey('k', () => setSearching((v) => !v));
  useHotkey('\\', toggleSidebar);
  useRevealOpenPage(pages);

  const addPage = () => {
    if (!create.isPending) create.mutate({});
  };

  return (
    <>
      <SearchDialog pages={pages ?? []} open={searching} onOpenChange={setSearching} />
      <SidebarFrame>
        <CloseSidebarButton />
        <SearchButton onClick={() => setSearching(true)} />
        <div className="flex-1 overflow-y-auto">
          {!pages && error && <ErrorState error={error} onRetry={() => void refetch()} />}
          {!pages && !error && <SidebarSkeleton />}
          {pages && (
            <>
              <PageList pages={pages} />
              <SidebarItem onClick={addPage}>
                <Plus /> New page
              </SidebarItem>
            </>
          )}
        </div>
        <TrashPopover workspaceId={workspaceId}>
          <SidebarItem>
            <Trash2 /> Trash
          </SidebarItem>
        </TrashPopover>
        <div className="border-sidebar-border -mx-2 border-t px-2 pt-2">
          <WorkspaceMenu workspaceId={workspaceId} />
        </div>
      </SidebarFrame>
    </>
  );
}

const VISIBLE_ROOTS = 10;

/** Uzun ro'yxat qisqartiriladi; ochiq sahifa turgan shox doim ko'rinadi. */
function PageList({ pages }: { pages: PageDto[] }) {
  const { pageId } = useParams<{ pageId?: string }>();
  const [showAll, setShowAll] = useState(false);
  const roots = childrenOf(pages, null);
  const open = pages.find((p) => p.id === pageId);
  const openRootId = open && (ancestorsOf(pages, open)[0] ?? open).id;
  const visible = roots.filter((p, i) => showAll || i < VISIBLE_ROOTS || p.id === openRootId);
  return (
    <>
      <ul className="space-y-px">
        {visible.map((page) => (
          <PageRow key={page.id} page={page} pages={pages} depth={0} />
        ))}
      </ul>
      {roots.length > VISIBLE_ROOTS && (
        <SidebarItem onClick={() => setShowAll(!showAll)}>
          <MoreHorizontal /> {showAll ? 'Show less' : 'View all'}
        </SidebarItem>
      )}
    </>
  );
}

/** Sahifa ochilganda uning barcha otalarini yoyadi; keyin foydalanuvchi ularni yopishi mumkin. */
function useRevealOpenPage(pages: PageDto[] = []) {
  const { pageId } = useParams<{ pageId?: string }>();
  const setExpanded = useUiStore((s) => s.setExpanded);
  const page = pages.find((p) => p.id === pageId);
  const ancestorIds = page ? ancestorsOf(pages, page).map((p) => p.id) : [];
  const path = ancestorIds.join();
  useEffect(() => {
    if (path) path.split(',').forEach((id) => setExpanded(id, true));
  }, [pageId, path, setExpanded]);
}

function SidebarItem(props: ComponentProps<'button'>) {
  return (
    <button
      className="hover:bg-accent flex h-[30px] w-full items-center gap-2 rounded-md px-2.5 text-sm font-medium [&_svg]:mx-px [&_svg]:size-[18px]"
      {...props}
    />
  );
}

function SearchButton({ onClick }: { onClick: () => void }) {
  const isMac = useHydrated() && navigator.platform.startsWith('Mac');
  return (
    <button
      className="bg-background text-muted-foreground hover:bg-accent mx-1 flex h-8 shrink-0 items-center justify-between rounded-lg border pr-1.5 pl-2 text-sm"
      onClick={onClick}
    >
      Search
      <kbd className="bg-accent rounded-sm px-1 font-sans text-xs">{isMac ? '⌘K' : 'Ctrl+K'}</kbd>
    </button>
  );
}

function SidebarSkeleton() {
  return (
    <div aria-busy className="space-y-2 px-2">
      <Skeleton className="h-5 w-4/5" />
      <Skeleton className="h-5 w-3/5" />
      <Skeleton className="h-5 w-2/3" />
    </div>
  );
}
