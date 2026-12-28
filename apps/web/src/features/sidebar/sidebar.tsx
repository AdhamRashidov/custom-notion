'use client';

import type { PageDto } from '@nova/shared';
import { ChevronsLeft, Plus, Search, SquarePen, Trash2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { type ComponentProps, type ReactNode, useState } from 'react';
import { ErrorState } from '@/components/error-state';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { childrenOf, pageHref } from '@/features/pages/page-tree';
import { useCreatePage, usePages } from '@/features/pages/use-pages';
import { useHotkey } from '@/hooks/use-hotkey';
import { useUiStore } from '@/lib/ui-store';
import { PageRow } from './page-row';
import { SearchDialog } from './search-dialog';
import { TrashPopover } from './trash-popover';
import { WorkspaceMenu } from './workspace-menu';

export function Sidebar({ workspaceId }: { workspaceId: string }) {
  const router = useRouter();
  const { sidebarOpen, toggleSidebar } = useUiStore();
  const [searching, setSearching] = useState(false);
  const { data: pages, error, refetch } = usePages(workspaceId);
  const create = useCreatePage(workspaceId);
  useHotkey('k', () => setSearching((v) => !v));
  useHotkey('\\', toggleSidebar);

  const addPage = () => {
    if (!create.isPending) create.mutate({}, { onSuccess: (page) => router.push(pageHref(page)) });
  };
  const favorites = pages?.filter((p) => p.isFavorite) ?? [];

  return (
    <>
      <SearchDialog pages={pages ?? []} open={searching} onOpenChange={setSearching} />
      {sidebarOpen && (
        <aside
          aria-label="Sidebar"
          className="bg-sidebar text-sidebar-foreground flex h-full w-60 shrink-0 flex-col gap-3 border-r p-2 max-sm:absolute max-sm:z-20 max-sm:w-72 max-sm:shadow-xl"
        >
          <div className="flex items-center gap-0.5">
            <WorkspaceMenu workspaceId={workspaceId} />
            <Button variant="ghost" size="icon" aria-label="Close sidebar" onClick={toggleSidebar}>
              <ChevronsLeft />
            </Button>
            <Button variant="ghost" size="icon" aria-label="Create a new page" onClick={addPage}>
              <SquarePen />
            </Button>
          </div>
          <SidebarItem onClick={() => setSearching(true)}>
            <Search /> Search
          </SidebarItem>
          <div className="flex-1 space-y-4 overflow-y-auto">
            {favorites.length > 0 && (
              <Section title="Favorites" roots={favorites} pages={pages ?? []} />
            )}
            {error && <ErrorState message={error.message} onRetry={() => void refetch()} />}
            {!pages && !error && <SidebarSkeleton />}
            {pages && (
              <Section title="Private" roots={childrenOf(pages, null)} pages={pages}>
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
        </aside>
      )}
    </>
  );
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
