import type { Node } from 'prosemirror-model';
import * as Y from 'yjs';

const CONTAINER = 'blockContainer';
const GROUP = 'blockGroup';

const elementsIn = (parent: Y.XmlFragment): Y.XmlElement[] =>
  parent.toArray().filter((node) => node instanceof Y.XmlElement);

/** `order` ning eng uzun o'suvchi qismi: shu bloklar joyida qoladi, qolgani ko'chgan. */
function longestRising(order: number[]): Set<number> {
  const tails: number[] = []; // `order` dagi o'rinlar
  const previous: number[] = [];
  order.forEach((value, i) => {
    let low = 0;
    let high = tails.length;
    while (low < high) {
      const middle = (low + high) >> 1;
      if (order[tails[middle]!]! < value) low = middle + 1;
      else high = middle;
    }
    previous[i] = low > 0 ? tails[low - 1]! : -1;
    tails[low] = i;
  });
  const rising = new Set<number>();
  for (let i = tails.at(-1) ?? -1; i >= 0; i = previous[i]!) rising.add(order[i]!);
  return rising;
}

/**
 * Umumiy hujjatdagi bloklar ro'yxatini muharrirnikiga moslaydi: ko'chgan blok o'chib, yangi joyida bo'sh
 * holda paydo bo'ladi, mazmunini keyin `y-prosemirror` to'ldiradi.
 *
 * Busiz u ko'chirishni qo'shni blokning id'si va matnini almashtirish deb yozardi. Shu lahzada boshqa odam
 * yozgan harflar begona blokda qolardi.
 */
export function alignBlocks(fragment: Y.XmlFragment, doc: Node, mapping: Map<unknown, unknown>) {
  const [group] = elementsIn(fragment);
  if (group && doc.firstChild) alignGroup(group, doc.firstChild, mapping);
}

function alignGroup(group: Y.XmlElement, target: Node, mapping: Map<unknown, unknown>): void {
  if (mapping.get(group) === target || target.type.name !== GROUP) return;
  const nodes: Node[] = [];
  target.forEach((node) => nodes.push(node));
  const ids = nodes.map(({ attrs }) => attrs.id as string | null);
  const current = elementsIn(group);
  if (ids.includes(null) || current.some(({ nodeName }) => nodeName !== CONTAINER)) return;

  const places = new Map(current.map((element, i) => [element.getAttribute('id'), i]));
  const order = ids.flatMap((id) => places.get(id!) ?? []);
  const kept = longestRising(order);
  for (let i = current.length - 1; i >= 0; i--) if (!kept.has(i)) group.delete(i, 1);

  nodes.forEach((node, i) => {
    const place = places.get(ids[i]!);
    if (place !== undefined && kept.has(place)) {
      const inner = elementsIn(current[place]!).find(({ nodeName }) => nodeName === GROUP);
      if (inner && node.lastChild) alignGroup(inner, node.lastChild, mapping);
      return;
    }
    const created = new Y.XmlElement(CONTAINER);
    created.setAttribute('id', ids[i]!);
    group.insert(i, [created]);
  });
}
