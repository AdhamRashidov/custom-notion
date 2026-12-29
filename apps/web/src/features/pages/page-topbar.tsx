import type { PageDto } from '@nova/shared';
import { MoreHorizontal } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { OpenSidebarButton } from '@/features/sidebar/sidebar-toggle';
import { PeopleHere } from '@/features/live/people-here';
import { SharePopover } from '@/features/sharing/share-popover';
import { Breadcrumb } from './breadcrumb';
import { PageActions } from './page-actions';
import { PageStatus } from './page-status';

export function PageTopbar({ page, pages }: { page: PageDto; pages: PageDto[] }) {
  return (
    <header className="flex h-11 shrink-0 items-center gap-1 px-3 text-sm">
      <OpenSidebarButton />
      <Breadcrumb page={page} pages={pages} />
      {!page.trashedAt && <PageStatus page={page} />}
      <span className="flex-1" />
      <PeopleHere pageId={page.id} />
      {/* Faqat havola orqali ochilgan sahifa ro'yxatda yo'q: uning Share oynasi ham yopiq */}
      {!page.trashedAt && pages.some((p) => p.id === page.id) && <SharePopover page={page} />}
      {!page.trashedAt && (
        <PageActions page={page}>
          <Button variant="ghost" size="icon" aria-label="Page actions">
            <MoreHorizontal />
          </Button>
        </PageActions>
      )}
    </header>
  );
}
