import { CONTENT_FRAGMENT } from '@nova/shared';
import * as Y from 'yjs';

/** Sahifa hujjatining tuzilishi: blockGroup → blockContainer(id) → [mazmuni, ichki blockGroup]. */
const CONTAINER = 'blockContainer';
const GROUP = 'blockGroup';
/** Ichma-ichlik chegarasi: undan chuqurini Yjs'ning o'zi ham aylanib chiqolmaydi. */
const MAX_DEPTH = 500;

export type Block = { id: string; element: Y.XmlElement };
type Parent = Y.XmlElement | Y.XmlFragment;
/** `any`: Yjs turlarining hodisalari bir-biriga mos emas, bu yerda ular ishlatilmaydi. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type AnyType = Y.AbstractType<any>;

export const rootOf = (doc: Y.Doc) => doc.getXmlFragment(CONTENT_FRAGMENT);
export const isContainer = (node: unknown): node is Y.XmlElement =>
  node instanceof Y.XmlElement && node.nodeName === CONTAINER;
export const isGroup = (node: unknown): node is Y.XmlElement =>
  node instanceof Y.XmlElement && node.nodeName === GROUP;

const elementsIn = (parent: Parent): Y.XmlElement[] =>
  (parent.toArray() as unknown[]).filter(
    (node): node is Y.XmlElement => node instanceof Y.XmlElement,
  );
/** Blokning mazmuni: paragraf, sarlavha, jadval... Bittadan ko'p bo'lsa sxema buzilgan. */
export const contentsOf = (container: Y.XmlElement): Y.XmlElement[] =>
  elementsIn(container).filter(({ nodeName }) => nodeName !== GROUP);
export const groupsOf = (parent: Parent) => elementsIn(parent).filter(isGroup);

/** Farzandlari, o'chirilganlari bilan. */
export function itemsOf(parent: AnyType): Y.Item[] {
  const items: Y.Item[] = [];
  for (let item = parent._start; item; item = item.right) items.push(item);
  return items;
}

export function nodeOf(item: Y.Item): Y.XmlElement | Y.XmlText | null {
  const type = item.content instanceof Y.ContentType ? item.content.type : null;
  return type instanceof Y.XmlElement || type instanceof Y.XmlText ? type : null;
}

/** O'chirilgan elementniki ham o'qiladi. */
export const attributesOf = (element: Y.XmlElement): [name: string, value: string][] =>
  [...element._map].map(([name, item]) => [name, item.content.getContent().at(-1) as string]);
export const idOf = (container: Y.XmlElement): string =>
  attributesOf(container).find(([name]) => name === 'id')?.[1] ?? '';

/** Hamma bloklar tartib bilan; `withDeleted` da o'chirilganlari ham. */
export function listBlocks(doc: Y.Doc, withDeleted = false): Block[] {
  const blocks: Block[] = [];
  const walk = (parent: AnyType, depth: number) => {
    if (depth > MAX_DEPTH) throw new RangeError('Bloklar juda chuqur joylashgan');
    for (const item of itemsOf(parent)) {
      const node = nodeOf(item);
      if (item.deleted && !withDeleted) continue;
      if (isContainer(node)) blocks.push({ id: idOf(node), element: node });
      if (isContainer(node) || isGroup(node)) walk(node, depth + 1);
    }
  };
  walk(rootOf(doc), 0);
  return blocks;
}

/** Tugun turgan blok va blok ichidagi mazmun elementi. */
export function placeOf(node: AnyType): { container: Y.XmlElement; content: AnyType } | null {
  for (let at = node; at.parent; at = at.parent) {
    if (isContainer(at.parent)) return { container: at.parent, content: at };
  }
  return null;
}

/** `parent.delete(tartib raqami)` har safar boshidan sanaydi: minglab nusxada server qotib qolardi. */
export function removeElements(elements: Y.XmlElement[]): void {
  const doc = elements[0]?.doc;
  doc?.transact((transaction) => elements.forEach(({ _item }) => _item!.delete(transaction)));
}

export function ensureGroup(parent: Parent): Y.XmlElement {
  const [group] = groupsOf(parent);
  if (group) return group;
  const created = new Y.XmlElement(GROUP);
  parent.push([created]);
  return created;
}
