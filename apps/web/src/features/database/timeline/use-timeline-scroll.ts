import { type RefObject, useEffectEvent, useLayoutEffect, useRef, useState } from 'react';
import { addDays, daysBetween } from '../dates';

/** Ikki tomonga 50 yildan: oldindan bor joyda aylantirish hech qachon sakramaydi. */
const RANGE_DAYS = 50 * 365;
/** Bugun ochilganda ko'rinadigan joyning shu ulushida turadi. */
const FOCUS = 0.3;

type Viewport = { left: number; top: number; width: number; height: number };

/** Aylanadigan oynaning o'lchami va joyi. */
export function useViewport() {
  const scroller = useRef<HTMLDivElement>(null);
  const [viewport, setViewport] = useState<Viewport>({ left: 0, top: 0, width: 0, height: 0 });
  const measure = () => {
    const { scrollLeft, scrollTop, clientWidth, clientHeight } = scroller.current!;
    setViewport({ left: scrollLeft, top: scrollTop, width: clientWidth, height: clientHeight });
  };
  useLayoutEffect(() => {
    const observer = new ResizeObserver(measure);
    observer.observe(scroller.current!);
    return () => observer.disconnect();
  }, []);
  return { scroller, viewport, measure };
}

type Options = {
  scroller: RefObject<HTMLDivElement | null>;
  viewport: Viewport;
  today: string;
  dayWidth: number;
  tableWidth: number;
};

/**
 * Vaqt o'qi: kunlar piksellarga aylanadi, `left` ko'rinadigan birinchi piksel. Chapdagi jadval
 * (`tableWidth`) o'qning ustida yopishib turadi.
 */
export function useTimelineAxis({ scroller, viewport, today, dayWidth, tableWidth }: Options) {
  const [origin] = useState(() => addDays(today, -RANGE_DAYS));
  /** Diqqat markazidagi kun (kasr bilan): masshtab almashganda joyida qoladi */
  const focus = useRef(RANGE_DAYS + 0.5);

  const area = Math.max(0, viewport.width - tableWidth);
  const xOf = (day: string) => daysBetween(origin, day) * dayWidth;

  const rememberFocus = () => {
    const { scrollLeft, clientWidth } = scroller.current!;
    focus.current = (scrollLeft + (clientWidth - tableWidth) * FOCUS) / dayWidth;
  };

  // Faqat masshtab almashganda: jadval ochilib-yopilganda vaqt joyidan qimirlamaydi
  const restoreFocus = useEffectEvent((width: number) => {
    const { clientWidth } = scroller.current!;
    const left = focus.current * width - (clientWidth - tableWidth) * FOCUS;
    scroller.current!.scrollTo({ left, behavior: 'instant' });
  });
  useLayoutEffect(() => restoreFocus(dayWidth), [dayWidth]);

  const scrollToX = (x: number) => {
    const { scrollLeft, clientWidth } = scroller.current!;
    const isNear = Math.abs(x - scrollLeft) < clientWidth * 3;
    scroller.current!.scrollTo({ left: x, behavior: isNear ? 'smooth' : 'instant' });
  };

  return {
    rememberFocus,
    viewport,
    area,
    xOf,
    width: 2 * RANGE_DAYS * dayWidth,
    firstDay: addDays(origin, Math.floor(viewport.left / dayWidth)),
    dayAt: (clientX: number): string => {
      const { left } = scroller.current!.getBoundingClientRect();
      const x = clientX - left + scroller.current!.scrollLeft - tableWidth;
      return addDays(origin, Math.floor(x / dayWidth));
    },
    scrollToDay: (day: string) => scrollToX(xOf(day) - area * FOCUS),
    scrollByDays: (days: number) => scrollToX(scroller.current!.scrollLeft + days * dayWidth),
  };
}

export type TimelineAxis = ReturnType<typeof useTimelineAxis>;
