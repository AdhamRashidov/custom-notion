'use client';

import type { PersonHere } from '@nova/shared';
import { type RefObject, useLayoutEffect, useState } from 'react';
import { blockElement } from './block-element';
import { PersonAvatar } from './person-avatar';
import { useOthersHere } from './use-page-room';

type Props = { pageId: string; container: RefObject<HTMLDivElement | null> };
type Placed = { person: PersonHere; top: number; index: number };

function placeAll(pageId: string, container: HTMLElement, people: PersonHere[]): Placed[] {
  const origin = container.getBoundingClientRect().top;
  const perBlock = new Map<string, number>();
  return people.flatMap((person) => {
    if (!person.place?.isCursor) return [];
    const { blockId } = person.place;
    // Ichidagi bloklar bilan emas, blokning o'z birinchi qatori bilan tekislanadi
    const content = blockElement(pageId, blockId)?.querySelector('.bn-block-content');
    if (!content) return []; // yig'ilgan toggle ichida
    const { top, height } = content.getBoundingClientRect();
    if (height === 0) return [];
    const index = perBlock.get(blockId) ?? 0;
    perBlock.set(blockId, index + 1);
    const line = parseFloat(getComputedStyle(content).paddingTop) || 0;
    return [{ person, top: top - origin + line, index }];
  });
}

/** Har kim qaysi blokda ishlayotgani: chap tomonda, blok tugmalaridan narida avatari. */
export function BlockPeople({ pageId, container }: Props) {
  const people = useOthersHere(pageId);
  const [placed, setPlaced] = useState<Placed[]>([]);

  useLayoutEffect(() => {
    const element = container.current;
    if (!element) return;
    const update = () => setPlaced(placeAll(pageId, element, people));
    update();
    if (people.length === 0) return;
    const editor = element.querySelector('.bn-editor');
    const resized = new ResizeObserver(update);
    resized.observe(element);
    // Bloklar o'rin almashsa balandlik o'zgarmaydi
    const moved = new MutationObserver(update);
    if (editor) moved.observe(editor, { childList: true, subtree: true });
    return () => {
      resized.disconnect();
      moved.disconnect();
    };
  }, [people, pageId, container]);

  return placed.map(({ person, top, index }) => (
    <span
      key={person.id}
      title={person.name}
      className="absolute -left-19 [--step:-10px] max-sm:-left-5 max-sm:[--step:-2px]"
      style={{ top, transform: `translateX(calc(${index} * var(--step)))`, zIndex: index }}
    >
      <PersonAvatar person={person} className="size-5" />
    </span>
  ));
}
