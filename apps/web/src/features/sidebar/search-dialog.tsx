'use client';

import type { PageDto } from '@nova/shared';
import { useRouter } from 'next/navigation';
import { useRef } from 'react';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandList,
} from '@/components/ui/command';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { byTitle, PageOption } from '@/features/pages/page-option';
import { pageHref } from '@/lib/routes';
import { useUiStore } from '@/lib/ui-store';
import { useIsMobile } from './use-is-mobile';

type Props = { pages: PageDto[]; open: boolean; onOpenChange: (open: boolean) => void };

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
                <PageOption
                  key={page.id}
                  page={page}
                  pages={pages}
                  onSelect={() => {
                    onOpenChange(false);
                    if (isMobile) closeSidebar();
                    router.push(pageHref(page));
                  }}
                />
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </DialogContent>
    </Dialog>
  );
}
