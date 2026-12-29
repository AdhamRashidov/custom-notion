import type { DateValue } from '@nova/shared';
import { type PointerEvent as ReactPointerEvent, useState } from 'react';
import { scrollParent } from '@/lib/scroll-parent';

type Preview = {
  id: string;
  value: DateValue;
  /** Sudrash boshlangandagi qiymat */
  stored: DateValue | undefined;
  isDropped: boolean;
};

const THRESHOLD = 4;
const EDGE = 36;
const EDGE_STEP = 10;

/** Ko'rsatkich chetga yetganda suradi. Chapda yopishgan jadval bo'lsa, chet undan boshlanadi (`data-inset-left`). */
function scrollAtEdge(scroller: HTMLElement, { clientX: x, clientY: y }: PointerEvent): boolean {
  const { left, right, top, bottom } = scroller.getBoundingClientRect();
  const inset = Number(scroller.dataset.insetLeft ?? 0);
  const step = (at: number, from: number, to: number) =>
    at < from + EDGE ? -EDGE_STEP : at > to - EDGE ? EDGE_STEP : 0;
  const [dx, dy] = [step(x, left + inset, right), step(y, top, bottom)];
  if (dx || dy) scroller.scrollBy(dx, dy);
  return Boolean(dx || dy);
}

/** Sudrashdan keyingi `click` qatorni ochib yubormasin. */
function swallowClick() {
  const swallow = (event: MouseEvent) => {
    event.stopPropagation();
    event.preventDefault();
  };
  window.addEventListener('click', swallow, { capture: true, once: true });
  setTimeout(() => window.removeEventListener('click', swallow, { capture: true }));
}

/**
 * Sanani sichqoncha bilan surish. Yangi sana darhol o'z joyida ko'rinadi, qo'yib yuborilganda
 * saqlanadi; Escape bekor qiladi. Barmoq bilan surish sahifani aylantiradi, sanani emas.
 */
export function useDateDrag(
  storedOf: (id: string) => DateValue | undefined,
  onDrop: (id: string, value: DateValue) => void,
) {
  const [preview, setPreview] = useState<Preview | null>(null);
  // Saqlangan qiymat yetib kelguncha yangi joyida turadi, aks holda karta bir lahza ortga sakraydi
  if (preview?.isDropped && storedOf(preview.id) !== preview.stored) setPreview(null);

  /** `valueAt`: ko'rsatkich shu joyda bo'lgandagi sana; null = bu yerga qo'yib bo'lmaydi. */
  const begin = (
    event: ReactPointerEvent<HTMLElement>,
    id: string,
    valueAt: (event: PointerEvent) => DateValue | null,
  ) => {
    if (event.button !== 0 || event.pointerType === 'touch') return;
    event.stopPropagation();
    const { clientX, clientY } = event;
    const scroller = scrollParent(event.currentTarget);
    const stored = storedOf(id);
    let last: PointerEvent | null = null;
    let value: DateValue | null = null;
    let frame = 0;

    const update = (at: PointerEvent) => {
      value = valueAt(at) ?? value;
      if (value) setPreview({ id, value, stored, isDropped: false });
    };
    const tick = () => {
      if (last && scrollAtEdge(scroller, last)) update(last);
      frame = requestAnimationFrame(tick);
    };
    const move = (at: PointerEvent) => {
      if (!last) {
        if (Math.hypot(at.clientX - clientX, at.clientY - clientY) < THRESHOLD) return;
        frame = requestAnimationFrame(tick);
      }
      last = at;
      update(at);
    };
    const finish = (isDropped: boolean) => {
      listeners.abort();
      cancelAnimationFrame(frame);
      if (!last) return;
      if (isDropped) swallowClick();
      const isChanged = value && (value.start !== stored?.start || value.end !== stored.end);
      if (!isDropped || !value || !isChanged) return setPreview(null);
      setPreview({ id, value, stored, isDropped: true });
      onDrop(id, value);
    };
    const cancel = (key: KeyboardEvent) => {
      if (key.key !== 'Escape' || !last) return;
      key.preventDefault();
      key.stopPropagation();
      finish(false);
    };

    const listeners = new AbortController();
    const { signal } = listeners;
    window.addEventListener('pointermove', move, { signal });
    window.addEventListener('pointerup', () => finish(true), { signal });
    window.addEventListener('pointercancel', () => finish(false), { signal });
    window.addEventListener('keydown', cancel, { signal, capture: true });
  };

  return { preview, begin };
}

export type BeginDrag = ReturnType<typeof useDateDrag>['begin'];
