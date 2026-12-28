'use client';

import type { PageDto } from '@nova/shared';
import { Plus, Search, SquarePen, Trash2 } from 'lucide-react';
import { useParams } from 'next/navigation';
import { type ComponentProps, type ReactNode, useEffect, useState } from 'react';
import { ErrorState } from '@/components/error-state';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { ancestorsOf, childrenOf } from '@/features/pages/page-tree';
import { useCreatePage, usePages } from '@/features/pages/use-pages';
import { useHotkey } from '@/hooks/use-hotkey';
import { useUiStore } from '@/lib/ui-store';
import { expandedKey, PageRow } from './page-row';
import { SearchDialog } from './search-dialog';
import { SidebarFrame } from './sidebar-frame';
import { CloseSidebarButton, toggleSidebar } from './sidebar-toggle';
import { TrashPopover } from './trash-popover';
import { WorkspaceMenu } from './workspace-menu';

const PRIVATE = 'Private';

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
  const favorites = pages?.filter((p) => p.isFavorite) ?? [];

  return (
    <>
      <SearchDialog pages={pages ?? []} open={searching} onOpenChange={setSearching} />
      <SidebarFrame>
        <div className="flex items-center gap-0.5">
          <WorkspaceMenu workspaceId={workspaceId} />
          <CloseSidebarButton />
          <Button variant="ghost" size="icon" aria-label="Create a new page" onClick={addPage}>
            <SquarePen />
          </Button>
        </div>
        <SidebarItem onClick={() => setSearching(true)}>
          <Search /> Search
        </SidebarItem>
        <div className="flex-1 space-y-4 overflow-y-auto">
          {pages && favorites.length > 0 && (
            <Section title="Favorites" roots={favorites} pages={pages} />
          )}
          {!pages && error && <ErrorState error={error} onRetry={() => void refetch()} />}
          {!pages && !error && <SidebarSkeleton />}
          {pages && (
            <Section title={PRIVATE} roots={childrenOf(pages, null)} pages={pages}>
              <SidebarItem onClick={addPage}>
                <Plus /> Add new
              </SidebarItem>
            </Section>
          )}
        </div>
        <TrashPopover workspaceId={workspaceId}>
          <SidebarItem>
            <Trash2 /> Trash
          </SidebarItem>
        </TrashPopover>
      </SidebarFrame>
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
    if (path) path.split(',').forEach((id) => setExpanded(expandedKey(PRIVATE, id), true));
  }, [pageId, path, setExpanded]);
}

function SidebarItem(props: ComponentProps<'button'>) {
  return (
    <button
      className="hover:bg-accent flex h-[30px] w-full items-center gap-2 rounded-md px-2.5 text-sm font-medium [&_svg]:size-[18px]"
      {...props}
    />
  );
}

type SectionProps = { title: string; roots: PageDto[]; pages: PageDto[]; children?: ReactNode };

function Section({ title, roots, pages, children }: SectionProps) {
  return (
    <section>
      <h2 className="text-muted-foreground px-2 pb-1 text-xs font-medium">{title}</h2>
      <ul>
        {roots.map((page) => (
          <PageRow key={page.id} page={page} pages={pages} depth={0} section={title} />
        ))}
      </ul>
      {children}
    </section>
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
