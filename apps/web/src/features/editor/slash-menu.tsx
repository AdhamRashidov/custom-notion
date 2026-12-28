import { filterSuggestionItems } from '@blocknote/core/extensions';
import {
  type DefaultReactSuggestionItem,
  getDefaultReactSlashMenuItems,
  SuggestionMenuController,
  useBlockNoteEditor,
} from '@blocknote/react';
import { FileText } from 'lucide-react';
import { BLOCK_MENU, PAGE_ITEM } from './schema';

/** "/" menyusi. "Page" shu sahifa ichida yangi sahifa ochadi. */
export function SlashMenu({ onCreatePage }: { onCreatePage: () => void }) {
  const editor = useBlockNoteEditor();
  const getItems = async (query: string) => {
    const page: DefaultReactSuggestionItem = {
      title: PAGE_ITEM,
      icon: <FileText size={18} />,
      onItemClick: onCreatePage,
    };
    const items = [page, ...getDefaultReactSlashMenuItems(editor)];
    const ordered = BLOCK_MENU.flatMap(([title, badge]) =>
      items
        .filter((item) => item.title === title)
        .map((item) => ({ ...item, badge, group: 'Basic blocks', size: 'small' as const })),
    );
    return filterSuggestionItems(ordered, query);
  };
  return <SuggestionMenuController triggerCharacter="/" getItems={getItems} />;
}
