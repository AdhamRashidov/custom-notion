import type { PageDto } from '@nova/shared';
import { MoreHorizontal } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { OpenSidebarButton } from '@/features/sidebar/sidebar-toggle';
import { Breadcrumb } from './breadcrumb';
import { PageActions } from './page-actions';

export function PageTopbar({ page, pages }: { page: PageDto; pages: PageDto[] }) {
  return (
    <header className="flex h-11 shrink-0 items-center gap-1 px-3 text-sm">
      <OpenSidebarButton />
      <Breadcrumb page={page} pages={pages} />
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
