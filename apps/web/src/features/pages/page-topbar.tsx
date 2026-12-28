'use client';

import type { PageDto } from '@nova/shared';
import { MoreHorizontal, Star } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { OpenSidebarButton } from '@/features/sidebar/sidebar-toggle';
import { cn } from '@/lib/utils';
import { Breadcrumb } from './breadcrumb';
import { PageActions } from './page-actions';
import { useToggleFavorite } from './use-pages';

const editedFormat = new Intl.DateTimeFormat('en', {
  month: 'short',
  day: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
});

export function PageTopbar({ page, pages }: { page: PageDto; pages: PageDto[] }) {
  const favorite = useToggleFavorite();
  return (
    <header className="flex h-11 shrink-0 items-center gap-1 px-3 text-sm">
      <OpenSidebarButton />
      <Breadcrumb page={page} pages={pages} />
      <time
        dateTime={page.updatedAt}
        className="text-muted-foreground hidden px-2 whitespace-nowrap sm:block"
      >
        Edited {editedFormat.format(new Date(page.updatedAt))}
      </time>
      {!page.trashedAt && (
        <>
          <Button
            variant="ghost"
            size="icon"
            aria-pressed={page.isFavorite}
            aria-label={page.isFavorite ? 'Remove from Favorites' : 'Add to Favorites'}
            onClick={() => favorite.mutate(page)}
          >
            <Star className={cn(page.isFavorite && 'text-favorite fill-current')} />
          </Button>
          <PageActions page={page}>
            <Button variant="ghost" size="icon" aria-label="Page actions">
              <MoreHorizontal />
            </Button>
          </PageActions>
        </>
      )}
    </header>
  );
}
