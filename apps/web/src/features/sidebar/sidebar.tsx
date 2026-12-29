'use client';

import type { PageDto, PageSection } from '@nova/shared';
import { MoreHorizontal, Plus, SquarePen, Trash2 } from 'lucide-react';
import { useParams } from 'next/navigation';
import { type ComponentProps, useEffect, useState } from 'react';
import { ErrorState } from '@/components/error-state';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';
import { InboxButton, InboxPanel } from '@/features/inbox/inbox';
import { ancestorsOf, childrenOf } from '@/features/pages/page-tree';
import { useCreatePage, usePages } from '@/features/pages/use-pages';
import { useWorkspaceRole } from '@/features/workspaces/use-workspaces';
import { useHotkey } from '@/hooks/use-hotkey';
import { useHydrated } from '@/hooks/use-hydrated';
import { useUiStore } from '@/lib/ui-store';
import { PageRow } from './page-row';
import { SearchDialog } from './search-dialog';
import { SidebarFrame } from './sidebar-frame';
import { CloseSidebarButton, toggleSidebar } from './sidebar-toggle';
import { useIsMobile } from './use-is-mobile';
import { TrashPopover } from './trash-popover';
import { WorkspaceMenu } from './workspace-menu';

export function Sidebar({ workspaceId }: { workspaceId: string }) {
  const [searching, setSearching] = useState(false);
  const [inboxOpen, setInboxOpen] = useState(false);
  const { sidebarOpen, closeSidebar } = useUiStore();
  const isMobile = useIsMobile();
  const { data: pages, error, refetch } = usePages(workspaceId);
  const create = useCreatePage(workspaceId);
  useHotkey('k', () => setSearching((v) => !v));
  useHotkey('\\', toggleSidebar);
  useRevealOpenPage(pages);

  const isGuest = useWorkspaceRole(workspaceId) === 'guest';
  const addPage = (isPrivate: boolean) => {
    if (!create.isPending) create.mutate({ isPrivate });
  };

  return (
    <>
      <SearchDialog pages={pages ?? []} open={searching} onOpenChange={setSearching} />
      <SidebarFrame>
        <div className="flex items-center">
          <CloseSidebarButton />
          <span className="flex-1" />
          <InboxButton
            workspaceId={workspaceId}
            open={inboxOpen}
            onClick={() => {
              setInboxOpen(!inboxOpen);
              if (isMobile) closeSidebar();
            }}
          />
          {!isGuest && (
            <Button
              variant="ghost"
              size="icon"
              aria-label="New page"
              onClick={() => addPage(false)}
            >
              <SquarePen className="size-4" />
            </Button>
          )}
        </div>
        <SearchButton onClick={() => setSearching(true)} />
        <div className="flex-1 overflow-y-auto">
          {!pages && error && <ErrorState error={error} onRetry={() => void refetch()} />}
          {!pages && !error && <SidebarSkeleton />}
          {pages && (
            <>
              {SECTIONS.map(([section, title]) => (
                <PageSectionList
                  key={section}
                  section={section}
                  title={title}
                  pages={pages}
                  onAdd={isGuest || section === 'shared' ? undefined : addPage}
                />
              ))}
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
      {inboxOpen && (isMobile || sidebarOpen) && (
        <InboxPanel workspaceId={workspaceId} onClose={() => setInboxOpen(false)} />
      )}
    </>
  );
}

const VISIBLE_ROOTS = 10;

const SECTIONS: [section: PageSection, title: string][] = [
  ['workspace', 'Workspace'],
  ['shared', 'Shared'],
  ['private', 'Private'],
];

type SectionProps = {
  section: PageSection;
  title: string;
  pages: PageDto[];
  /** Shu bo'limda sahifa yaratish; berilmasa yaratib bo'lmaydi */
  onAdd?: (isPrivate: boolean) => void;
};

/** Uzun ro'yxat qisqartiriladi; ochiq sahifa turgan shox doim ko'rinadi. */
function PageSectionList({ section, title, pages, onAdd }: SectionProps) {
  const { pageId } = useParams<{ pageId?: string }>();
  const [showAll, setShowAll] = useState(false);
  const roots = childrenOf(pages, null).filter((page) => page.section === section);
  const open = pages.find((p) => p.id === pageId);
  const openRootId = open && (ancestorsOf(pages, open)[0] ?? open).id;
  const visible = roots.filter((p, i) => showAll || i < VISIBLE_ROOTS || p.id === openRootId);
  if (roots.length === 0 && !onAdd) return null;
  const add = () => onAdd?.(section === 'private');
  return (
    <section aria-label={title} className="group/section mb-3">
      <div className="text-muted-foreground flex h-7 items-center justify-between pr-1 pl-2.5 text-xs font-medium">
        <h2>{title}</h2>
        {onAdd && (
          <button
            aria-label={`Add a page to ${title}`}
            className="hover:bg-accent grid size-5 place-items-center rounded-sm opacity-0 group-hover/section:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:opacity-100"
            onClick={add}
          >
            <Plus className="size-4" />
          </button>
        )}
      </div>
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
      {onAdd && section === 'workspace' && (
        <SidebarItem onClick={add}>
          <Plus /> New page
        </SidebarItem>
      )}
    </section>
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
