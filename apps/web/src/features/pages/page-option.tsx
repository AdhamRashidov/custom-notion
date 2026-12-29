import type { PageDto } from '@nova/shared';
import { defaultFilter } from 'cmdk';
import { CommandItem } from '@/components/ui/command';
import { PageIcon } from './page-icon';
import { ancestorsOf, pageTitle } from './page-tree';

/** `value` faqat belgilovchi (id): qidiruv sarlavha bo'yicha. */
export const byTitle = (_id: string, search: string, [title = '']: string[] = []) =>
  defaultFilter(title, search);

type Props = { page: PageDto; pages: PageDto[]; onSelect: () => void };

/** Qidiruvli ro'yxatdagi sahifa: sarlavhasi va qayerdaligi. */
export function PageOption({ page, pages, onSelect }: Props) {
  return (
    <CommandItem value={page.id} keywords={[pageTitle(page)]} onSelect={onSelect}>
      <PageIcon page={page} />
      <span className="truncate">{pageTitle(page)}</span>
      <span className="text-muted-foreground truncate text-xs">
        {ancestorsOf(pages, page).map(pageTitle).join(' / ')}
      </span>
    </CommandItem>
  );
}
