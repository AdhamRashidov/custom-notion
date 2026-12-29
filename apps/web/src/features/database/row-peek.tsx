'use client';

import type { PageDto } from '@nova/shared';
import { ChevronsRight, Maximize2, MoreHorizontal } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useEffectEvent } from 'react';
import { Button } from '@/components/ui/button';
import { PeopleHere } from '@/features/live/people-here';
import { PageActions } from '@/features/pages/page-actions';
import { PageBody } from '@/features/pages/page-body';
import { pageTitle } from '@/features/pages/page-tree';
import { pageHref } from '@/lib/routes';

type Props = { page: PageDto; pages: PageDto[]; onClose: () => void };

/** Qator sahifasi jadvalning yonida ochiladi; telefonda butun ekranni egallaydi. */
export function RowPeek({ page, pages, onClose }: Props) {
  const closeOnEscape = useEffectEvent((event: KeyboardEvent) => {
    // Ochiq menyu yoki katak Escape'ni o'zi ishlatgan bo'lsa, oyna qoladi
    if (event.key === 'Escape' && !event.defaultPrevented) onClose();
  });
  useEffect(() => {
    const listener = (event: KeyboardEvent) => closeOnEscape(event);
    window.addEventListener('keydown', listener);
    return () => window.removeEventListener('keydown', listener);
  }, []);
  return (
    <aside
      aria-label={pageTitle(page)}
      className="bg-background flex w-1/2 min-w-96 flex-col border-l max-md:fixed max-md:inset-0 max-md:z-30 max-md:w-full max-md:min-w-0"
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
        <PageBody key={page.id} page={page} pages={pages} className="px-6 pt-6 sm:px-12" />
      </div>
    </aside>
  );
}
