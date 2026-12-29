import type { BlockNoteEditor } from '@blocknote/core';
import type { Node } from 'prosemirror-model';
import { useEffect } from 'react';
import { ySyncPluginKey, yUndoPluginKey } from 'y-prosemirror';
import type { Doc, UndoManager, XmlFragment } from 'yjs';
import { alignBlocks } from './align-blocks';

/** `y-prosemirror` ning muharrir o'zgarishini umumiy hujjatga yozadigan qismi. */
type Binding = {
  doc: Doc;
  type: XmlFragment;
  mapping: Map<unknown, unknown>;
  _prosemirrorChanged: (doc: Node) => void;
};

/** Muharrir va umumiy hujjat orasidagi bog'lanishni birga tahrirlashga moslaydi. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- sxemaning ahamiyati yo'q
export function useSharedBlocks(editor: BlockNoteEditor<any, any, any>) {
  useEffect(() => {
    const state = editor.prosemirrorState;
    const binding = ySyncPluginKey.getState(state)?.binding as Binding | undefined;
    const undoManager = yUndoPluginKey.getState(state)?.undoManager as UndoManager | undefined;
    if (!binding || !undoManager) return;

    const write = binding._prosemirrorChanged.bind(binding);
    binding._prosemirrorChanged = (doc) =>
      binding.doc.transact(() => {
        alignBlocks(binding.type, doc, binding.mapping);
        write(doc);
      }, ySyncPluginKey);

    // Sukut bo'yicha paragraf o'chirilmaydi: tur almashtirishni qayta bajarganda blok ikki mazmunli bo'lib,
    // muharrir uni butunlay o'chirib yuborardi
    undoManager.deleteFilter = () => true;
    return () => {
      binding._prosemirrorChanged = write;
    };
  }, [editor]);
}
