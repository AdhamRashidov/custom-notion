import type { PartialBlock } from '@blocknote/core';
import { SideMenuExtension } from '@blocknote/core/extensions';
import {
  BlockColorsItem,
  DragHandleMenu,
  RemoveBlockItem,
  useBlockNoteEditor,
  useComponentsContext,
  useExtensionState,
  usePortalElement,
} from '@blocknote/react';
import { duplicateBlock, turnIntoItems } from './block-actions';

/** Blok tutqichi (⋮⋮) bosilganda ochiladigan menyu. */
export function BlockMenu() {
  const editor = useBlockNoteEditor();
  const { Generic } = useComponentsContext()!;
  const portalElement = usePortalElement();
  const block = useExtensionState(SideMenuExtension, {
    editor,
    selector: (state) => state && editor.getBlock(state.blockId),
  });
  if (!block) return null;
  const canTurn = Array.isArray(block.content);
  return (
    <DragHandleMenu>
      {canTurn && (
        <Generic.Menu.Root position="right" sub portalElement={portalElement}>
          <Generic.Menu.Trigger sub>
            <Generic.Menu.Item className="bn-menu-item" subTrigger>
              Turn into
            </Generic.Menu.Item>
          </Generic.Menu.Trigger>
          <Generic.Menu.Dropdown sub className="bn-menu-dropdown">
            {turnIntoItems(editor).map(({ name, type, props, icon: Icon }) => (
              <Generic.Menu.Item
                key={name}
                className="bn-menu-item"
                icon={<Icon size={16} />}
                onClick={() => editor.updateBlock(block, { type, props } as PartialBlock)}
              >
                {name}
              </Generic.Menu.Item>
            ))}
          </Generic.Menu.Dropdown>
        </Generic.Menu.Root>
      )}
      <BlockColorsItem>Color</BlockColorsItem>
      <Generic.Menu.Item className="bn-menu-item" onClick={() => duplicateBlock(editor, block)}>
        Duplicate
      </Generic.Menu.Item>
      <RemoveBlockItem>Delete</RemoveBlockItem>
    </DragHandleMenu>
  );
}
