import type { BlockNoteEditor } from '@blocknote/core';
import { TextSelection } from 'prosemirror-state';
import type { EditorView } from 'prosemirror-view';
import { useEffect } from 'react';
import type { Doc, Transaction } from 'yjs';
import { changesBlocks, REMOTE } from './page-room';
import { roomOf } from './use-page-room';

const CONTAINER = 'blockContainer';

/** ProseMirror ichki qismi: ekrandagi o'zgarishlarni kutmasdan o'qitadi. */
type DomObserver = { forceFlush(): void; flush(): void };

/** Kursorning joyi: qaysi blok, uning matni va matndagi o'rni. */
type Spot = { blockId: string; text: string; offset: number };

function spotAt({ state }: EditorView, position: number): Spot | null {
  const at = state.doc.resolve(position);
  for (let depth = at.depth; depth > 0; depth--) {
    const node = at.node(depth);
    if (node.type.name !== CONTAINER) continue;
    return { blockId: node.attrs.id, text: at.parent.textContent, offset: at.parentOffset };
  }
  return null;
}

/** Boshqa odam kursordan oldin yoki keyin yozgan bo'lsa ham kursor o'z harflari orasida qoladi. */
function moveOffset({ text, offset }: Spot, current: string): number {
  if (current.startsWith(text.slice(0, offset))) return offset;
  if (current.endsWith(text.slice(offset))) return current.length - (text.length - offset);
  return Math.min(offset, current.length);
}

function positionOf({ state }: EditorView, spot: Spot): number | null {
  let position: number | null = null;
  state.doc.descendants((node, start) => {
    if (position !== null) return false;
    if (node.type.name !== CONTAINER || node.attrs.id !== spot.blockId) return true;
    const content = node.firstChild;
    // Jadvalda kataklar ko'p: qaysi biri ekanini blokning o'zi aytmaydi
    if (content?.isTextblock) position = start + 2 + moveOffset(spot, content.textContent);
    return false;
  });
  return position;
}

/**
 * Boshqa odam blokni ko'chirsa yoki turini almashtirsa, u o'chib qayta yaratiladi va kursor qo'shni blokka
 * tushib qoladi: keyingi harflar o'sha yerga yozilardi. Kursor o'z blokiga qaytariladi.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- sxemaning ahamiyati yo'q
export function useKeepCaret(editor: BlockNoteEditor<any, any, any>, doc: Doc, pageId: string) {
  useEffect(() => {
    const room = roomOf(pageId);
    // Brauzer kursor ko'chganini kechikib bildiradi: shu orada kelgan tahrir uni eski joyiga qaytarardi
    const readScreen = () => {
      const view = editor.prosemirrorView as
        (EditorView & { domObserver: DomObserver }) | undefined;
      view?.domObserver.forceFlush();
      view?.domObserver.flush();
    };
    room.beforeShow = readScreen;
    let spots: (Spot | null)[] = [];
    const before = ({ origin }: Transaction) => {
      const view = editor.prosemirrorView;
      if (origin !== REMOTE || !(view?.state.selection instanceof TextSelection)) return;
      const { anchor, head } = view.state.selection;
      spots = [spotAt(view, anchor), spotAt(view, head)];
    };
    const after = (transaction: Transaction) => {
      const view = editor.prosemirrorView;
      const [from, to] = spots;
      spots = [];
      if (!view || !from || !to || !changesBlocks(transaction)) return;
      const anchor = positionOf(view, from);
      const head = positionOf(view, to);
      const { selection, tr } = view.state;
      if (anchor === null || head === null) return;
      if (selection.anchor === anchor && selection.head === head) return;
      view.dispatch(tr.setSelection(TextSelection.create(tr.doc, anchor, head)));
    };
    doc.on('beforeTransaction', before);
    doc.on('afterTransaction', after);
    return () => {
      if (room.beforeShow === readScreen) room.beforeShow = null;
      doc.off('beforeTransaction', before);
      doc.off('afterTransaction', after);
    };
  }, [editor, doc, pageId]);
}
