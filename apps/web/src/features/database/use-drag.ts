import { type DragEvent, useState } from 'react';
import type { DropPlace } from './group/group';

export type DragItem = { group: string; id: string };
export type DropTarget = DropPlace & { group: string };

const TYPE = 'application/x-nova-item';

type Options = {
  axis?: 'x' | 'y';
  canDrop?: (item: DragItem, group: string) => boolean;
  onDrop: (item: DragItem, target: DropTarget) => void;
};

/**
 * Guruhlarga bo'lingan elementlarni sudrash. Element ustida uning oldi yoki keti, guruhning bo'sh
 * joyida esa oxiri tanlanadi. Bitta sahifadagi har xil sudrashlar bir-biriga aralashmaydi.
 */
export function useDrag({ axis = 'y', canDrop = () => true, onDrop }: Options) {
  const [dragged, setDragged] = useState<DragItem | null>(null);
  const [target, setTarget] = useState<DropTarget | null>(null);
  const reset = () => {
    setDragged(null);
    setTarget(null);
  };
  const over = (event: DragEvent, next: DropTarget) => {
    if (!dragged || event.defaultPrevented) return;
    if (!canDrop(dragged, next.group)) return setTarget(null);
    event.preventDefault();
    setTarget((current) =>
      current?.group === next.group && current.id === next.id && current.after === next.after
        ? current
        : next,
    );
  };

  return {
    dragged,
    itemProps: (item: DragItem) => ({
      draggable: true,
      onDragStart: (event: DragEvent<HTMLElement>) => {
        setDragged(item);
        event.dataTransfer.effectAllowed = 'move';
        event.dataTransfer.setData(TYPE, item.id); // Firefox ma'lumotsiz sudramaydi
        const row = event.currentTarget.closest('[role="row"], li');
        if (row) event.dataTransfer.setDragImage(row, 0, 0);
      },
      onDragEnd: reset,
    }),
    dropProps: ({ group, id }: DragItem) => ({
      onDragOver: (event: DragEvent<HTMLElement>) => {
        const { top, left, width, height } = event.currentTarget.getBoundingClientRect();
        const after =
          axis === 'y' ? event.clientY > top + height / 2 : event.clientX > left + width / 2;
        over(event, { group, id, after });
      },
    }),
    groupProps: (group: string) => ({
      onDragOver: (event: DragEvent<HTMLElement>) => over(event, { group, id: null, after: true }),
      onDrop: (event: DragEvent<HTMLElement>) => {
        if (!dragged || !target) return;
        event.preventDefault();
        reset();
        onDrop(dragged, target);
      },
    }),
    /** Tushadigan joy chizig'i. */
    markerOf: ({ group, id }: DragItem): 'before' | 'after' | undefined => {
      if (target?.id !== id || target.group !== group || dragged?.id === id) return undefined;
      return target.after ? 'after' : 'before';
    },
    isOver: (group: string) => target?.group === group && dragged?.group !== group,
  };
}

const EDGE = 60;
const STEP = 16;
const stepAt = (at: number, from: number, to: number) =>
  at < from + EDGE ? -STEP : at > to - EDGE ? STEP : 0;

/** Sudralayotgan element chetga yetganda shu yo'nalishda aylanadigan otalarni suradi. */
export function scrollAtEdge({ currentTarget, clientX, clientY }: DragEvent<HTMLElement>): void {
  for (let el: HTMLElement | null = currentTarget; el; el = el.parentElement) {
    const { overflowX, overflowY } = getComputedStyle(el);
    const { left, right, top, bottom } = el.getBoundingClientRect();
    const canScroll = (overflow: string) => overflow === 'auto' || overflow === 'scroll';
    el.scrollBy(
      canScroll(overflowX) && el.scrollWidth > el.clientWidth ? stepAt(clientX, left, right) : 0,
      canScroll(overflowY) && el.scrollHeight > el.clientHeight ? stepAt(clientY, top, bottom) : 0,
    );
  }
}
