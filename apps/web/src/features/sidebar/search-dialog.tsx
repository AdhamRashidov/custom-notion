'use client';

import type { PageDto } from '@nova/shared';
import { defaultFilter } from 'cmdk';
import { useRouter } from 'next/navigation';
import { useRef } from 'react';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { PageIcon } from '@/features/pages/page-icon';
import { ancestorsOf, pageTitle } from '@/features/pages/page-tree';
import { pageHref } from '@/lib/routes';
import { useUiStore } from '@/lib/ui-store';
import { useIsMobile } from './use-is-mobile';

type Props = { pages: PageDto[]; open: boolean; onOpenChange: (open: boolean) => void };

/** `value` sahifa id'si: u bo'yicha emas, faqat sarlavha bo'yicha qidiriladi. */
const byTitle = (_id: string, search: string, [title = '']: string[] = []) =>
  defaultFilter(title, search);

/** ⌘K bilan ham ochiladi, shuning uchun yopilgach fokus avvalgi joyiga qo'lda qaytariladi. */
export function SearchDialog({ pages, open, onOpenChange }: Props) {
  const router = useRouter();
  const isMobile = useIsMobile();
  const closeSidebar = useUiStore((s) => s.closeSidebar);
  const opener = useRef<Element>(null);
  const recent = [...pages].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        className="top-1/3 translate-y-0 overflow-hidden p-0"
        onOpenAutoFocus={() => {
          opener.current = document.activeElement;
        }}
        onCloseAutoFocus={() => {
          if (opener.current instanceof HTMLElement) opener.current.focus();
        }}
      >
        <DialogTitle className="sr-only">Search</DialogTitle>
        <DialogDescription className="sr-only">Find a page by title</DialogDescription>
        <Command filter={byTitle}>
          <CommandInput placeholder="Search pages…" />
          <CommandList>
            <CommandEmpty>No results</CommandEmpty>
            <CommandGroup heading="Pages">
              {recent.map((page) => (
                <CommandItem
                  key={page.id}
                  value={page.id}
                  keywords={[pageTitle(page)]}
                  onSelect={() => {
                    onOpenChange(false);
                    if (isMobile) closeSidebar();
                    router.push(pageHref(page));
                  }}
                >
                  <PageIcon icon={page.icon} />
                  <span className="truncate">{pageTitle(page)}</span>
                  <span className="text-muted-foreground truncate text-xs">
                    {ancestorsOf(pages, page).map(pageTitle).join(' / ')}
                  </span>
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </DialogContent>
    </Dialog>
  );
}
