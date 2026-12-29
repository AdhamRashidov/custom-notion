import type { Place } from '@nova/shared';
import { type RefObject, useEffect } from 'react';
import { blockIdOf } from './block-element';
import { roomOf } from './use-page-room';

const SCROLL_DELAY_MS = 300;

/** Ekran o'rtasida turgan blok: odam hozir shu yerni o'qiyapti. */
function blockInView(container: HTMLElement): string | null {
  const { left, width, top, bottom } = container.getBoundingClientRect();
  const y = Math.min(Math.max(window.innerHeight / 2, top + 1), bottom - 1);
  return blockIdOf(document.elementFromPoint(left + width / 2, y));
}

/**
 * Boshqalarga qayerda ekanimizni bildiradi: bosilgan yoki kursor turgan blok, u bo'lmasa ekrandagisi.
 * Muharrir (`container`) ichida ishlaydi, faqat o'qiyotgan odamda ham.
 */
export function useMyPlace(pageId: string, container: RefObject<HTMLDivElement | null>) {
  useEffect(() => {
    const element = container.current;
    if (!element) return;
    const room = roomOf(pageId);
    let hasCursor = false;
    let timer: number | undefined;
    const moveTo = (blockId: string | null, isCursor: boolean) => {
      const place: Place | null = blockId ? { blockId, isCursor } : null;
      if (place) room.moveTo(place);
    };
    const onSelect = () => {
      const node = document.getSelection()?.anchorNode;
      if (!node || !element.contains(node)) return;
      const blockId = blockIdOf(node instanceof Element ? node : node.parentElement);
      if (!blockId) return;
      hasCursor = true;
      moveTo(blockId, true);
    };
    const read = () => {
      timer = undefined;
      if (!hasCursor) moveTo(blockInView(element), false);
    };
    const onScroll = () => {
      timer ??= window.setTimeout(read, SCROLL_DELAY_MS);
    };
    onScroll();
    document.addEventListener('selectionchange', onSelect);
    window.addEventListener('scroll', onScroll, { capture: true, passive: true });
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('selectionchange', onSelect);
      window.removeEventListener('scroll', onScroll, { capture: true });
      room.moveTo(null);
    };
  }, [pageId, container]);
}
