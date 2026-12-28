'use client';

import type { PageDto } from '@nova/shared';
import { ChevronsRight, MoreHorizontal, Star } from 'lucide-react';
import Link from 'next/link';
import { Fragment } from 'react';
import { Button } from '@/components/ui/button';
import { useUiStore } from '@/lib/ui-store';
import { cn } from '@/lib/utils';
import { PageActions } from './page-actions';
import { PageIcon } from './page-icon';
import { ancestorsOf, pageHref, pageTitle } from './page-tree';
import { useToggleFavorite } from './use-pages';

const editedFormat = new Intl.DateTimeFormat('en', {
  month: 'short',
  day: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
});

export function PageTopbar({ page, pages }: { page: PageDto; pages: PageDto[] }) {
  const { sidebarOpen, toggleSidebar } = useUiStore();
  const favorite = useToggleFavorite();
  const path = [...ancestorsOf(pages, page), page];
  return (
    <header className="flex h-11 shrink-0 items-center gap-1 px-3 text-sm">
      {!sidebarOpen && (
        <Button variant="ghost" size="icon" aria-label="Open sidebar" onClick={toggleSidebar}>
          <ChevronsRight />
        </Button>
      )}
      <nav aria-label="Breadcrumb" className="flex min-w-0 flex-1 items-center">
        {path.map((p, i) => (
          <Fragment key={p.id}>
            {i > 0 && <span className="text-muted-foreground/60 px-0.5">/</span>}
            <Link
              href={pageHref(p)}
              aria-current={p.id === page.id ? 'page' : undefined}
              className="hover:bg-accent flex min-w-0 items-center gap-1.5 rounded-md px-1.5 py-1"
            >
              <PageIcon icon={p.icon} />
              <span className="truncate">{pageTitle(p)}</span>
            </Link>
          </Fragment>
        ))}
      </nav>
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
            <Star className={cn(page.isFavorite && 'fill-amber-400 text-amber-400')} />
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
