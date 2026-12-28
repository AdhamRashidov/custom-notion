'use client';

import type { PageDto } from '@nova/shared';
import { useRouter } from 'next/navigation';
import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command';
import { PageIcon } from '@/features/pages/page-icon';
import { ancestorsOf, pageHref, pageTitle } from '@/features/pages/page-tree';

type Props = { pages: PageDto[]; open: boolean; onOpenChange: (open: boolean) => void };

export function SearchDialog({ pages, open, onOpenChange }: Props) {
  const router = useRouter();
  const recent = [...pages].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  return (
    <CommandDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Search"
      description="Find a page by title"
    >
      <Command>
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
    </CommandDialog>
  );
}
