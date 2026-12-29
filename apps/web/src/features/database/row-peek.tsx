'use client';

import type { OPEN_MODES, PageDto } from '@nova/shared';
import { ChevronsRight, Maximize2, MoreHorizontal } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useEffectEvent } from 'react';
import { Button } from '@/components/ui/button';
import { PeopleHere } from '@/features/live/people-here';
import { PageActions } from '@/features/pages/page-actions';
import { PageBody } from '@/features/pages/page-body';
import { PageCover } from '@/features/pages/page-cover';
import { pageTitle } from '@/features/pages/page-tree';
import { pageHref } from '@/lib/routes';
import { cn } from '@/lib/utils';

type Props = {
  page: PageDto;
  pages: PageDto[];
  mode: (typeof OPEN_MODES)[number];
  onClose: () => void;
};

/** Qator sahifasi jadvalning yonida ochiladi; telefonda butun ekranni egallaydi. */
export function RowPeek({ page, pages, mode, onClose }: Props) {
  const closeOnEscape = useEffectEvent((event: KeyboardEvent) => {
    // Ochiq menyu yoki katak Escape'ni o'zi ishlatgan bo'lsa, oyna qoladi
    if (event.key === 'Escape' && !event.defaultPrevented) onClose();
  });
  useEffect(() => {
    const listener = (event: KeyboardEvent) => closeOnEscape(event);
    window.addEventListener('keydown', listener);
    return () => window.removeEventListener('keydown', listener);
  }, []);
  const peek = (
    <aside
      aria-label={pageTitle(page)}
      className={cn(
        'bg-background flex flex-col max-md:fixed max-md:inset-0 max-md:z-30 max-md:size-full max-md:min-w-0',
        mode === 'center'
          ? 'h-[calc(100%-9rem)] w-full max-w-[970px] overflow-hidden rounded-xl shadow-2xl'
          : 'w-1/2 min-w-96 border-l',
      )}
      onClick={(event) => event.stopPropagation()}
    >
      <div className="flex h-11 shrink-0 items-center gap-1 px-3">
        <Button variant="ghost" size="icon" aria-label="Close" onClick={onClose}>
          <ChevronsRight />
        </Button>
        <Button asChild variant="ghost" size="icon">
          <Link href={pageHref(page)} aria-label="Open as full page">
            <Maximize2 />
          </Link>
        </Button>
        <span className="flex-1" />
        <PeopleHere pageId={page.id} />
        <PageActions page={page}>
          <Button variant="ghost" size="icon" aria-label="Page actions">
            <MoreHorizontal />
          </Button>
        </PageActions>
      </div>
      <div className="flex-1 overflow-y-auto">
        <PageCover key={`cover-${page.id}`} page={page} />
        <PageBody
          key={page.id}
          page={page}
          pages={pages}
          className={cn('px-6 sm:px-12', page.cover ? 'pt-9' : 'pt-6')}
        />
      </div>
    </aside>
  );
  if (mode !== 'center') return peek;
  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center bg-black/40 px-16 max-md:px-0"
      onClick={onClose}
    >
      {peek}
    </div>
  );
}
