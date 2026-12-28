import { filterSuggestionItems } from '@blocknote/core/extensions';
import {
  type DefaultReactSuggestionItem,
  getDefaultReactSlashMenuItems,
  SuggestionMenuController,
  useBlockNoteEditor,
} from '@blocknote/react';
import { FileText, Table2 } from 'lucide-react';
import type { PageKind } from '@nova/shared';
import { BLOCK_MENU, DATABASE_ITEM, PAGE_ITEM } from './schema';

/** "/" menyusi. "Page" va "Database" shu sahifa ichida yangisini ochadi. */
export function SlashMenu({ onCreatePage }: { onCreatePage: (kind: PageKind) => void }) {
  const editor = useBlockNoteEditor();
  const getItems = async (query: string) => {
    const pages: DefaultReactSuggestionItem[] = [
      {
        title: PAGE_ITEM,
        icon: <FileText size={18} />,
        onItemClick: () => onCreatePage('page'),
      },
      {
        title: DATABASE_ITEM,
        icon: <Table2 size={18} />,
        onItemClick: () => onCreatePage('database'),
      },
    ];
    const items = [...pages, ...getDefaultReactSlashMenuItems(editor)];
    const ordered = BLOCK_MENU.flatMap(([title, badge]) =>
      items
        .filter((item) => item.title === title)
        .map((item) => ({ ...item, badge, group: 'Basic blocks', size: 'small' as const })),
    );
    return filterSuggestionItems(ordered, query);
  };
  return <SuggestionMenuController triggerCharacter="/" getItems={getItems} />;
}
