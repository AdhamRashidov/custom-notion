import { insertNear, replayEdit } from '@nova/shared';
import * as Y from 'yjs';
import {
  type AnyType,
  type Block,
  attributesOf,
  contentsOf,
  ensureGroup,
  groupsOf,
  idOf,
  isContainer,
  isGroup,
  itemsOf,
  listBlocks,
  nodeOf,
  placeOf,
  removeElements,
  rootOf,
} from './blocks.js';

type Deleted = Parameters<typeof Y.isDeleted>[0];

/**
 * Yjs'da blokni ko'chirish yoki turini almashtirish = eskisini o'chirib, nusxasini qo'yish. Shu lahzada
 * boshqa odam eskisiga yozgan harf yoki qo'ygan blok u bilan birga o'chib ketadi.
 *
 * Buni ajratish mumkin: tahrirda faqat muallif ko'rib turib o'chirgan narsalar yozilgan. O'chgan-u, bu
 * ro'yxatda yo'q narsa bexosdan ketgan va blokning tirik nusxasiga qaytariladi. Bir blokni ikki kishi
 * o'zgartirsa birinchi kelgani qoladi, ikkinchisining yozgani unga qo'shiladi.
 *
 * `doc` da `gc` o'chiq bo'lishi shart: o'chgan narsa o'qiladi.
 */
export function mergeUpdate(doc: Y.Doc, update: Uint8Array): Merged {
  // Buzuq tahrir hujjatga tegmasdan xato chiqarishi kerak
  const own = Y.decodeUpdate(update).ds;
  const applied = doc.transact((transaction) => {
    Y.applyUpdate(doc, update);
    return transaction;
  });
  const isAdded: IsAdded = ({ id }) => id.clock >= (applied.beforeState.get(id.client) ?? 0);
  const before = Y.encodeStateVector(doc);
  const dropped = doc.transact((transaction) => {
    if (isStructural(applied)) dropLateCopies(doc, applied, isAdded);
    return transaction;
  });
  const isRestored = doc.transact((transaction) => {
    const lost = findLost(transaction, [applied, dropped], own);
    if (lost.size === 0) return false;
    const rescue = new Rescue(doc, { lost, own, isAdded });
    rescue.returnBlocks();
    rescue.returnChanges();
    return rescue.isRestored;
  });
  const isChanged = isRestored || dropped.deleteSet.clients.size > 0;
  return {
    added: isChanged ? Y.encodeStateAsUpdate(doc, before) : null,
    isStructural: isStructural(applied),
  };
}

export type Merged = {
  /** Muallif ham qabul qilishi kerak bo'lgan qo'shimcha o'zgarish */
  added: Uint8Array | null;
  /** Matn emas, bloklar o'zgardi */
  isStructural: boolean;
};

/** Element shu tahrirda paydo bo'lganmi. */
type IsAdded = (item: Y.Item) => boolean;

const isStructural = ({ changed }: Y.Transaction) =>
  [...changed.keys()].some((type) => !(type instanceof Y.XmlText));

/** Ikkilangan blok va ikki mazmunli blok: muharrir bundaylarni butunlay o'chirib yuborardi. */
function dropLateCopies(doc: Y.Doc, { changed }: Y.Transaction, isAdded: IsAdded): void {
  const late: Y.XmlElement[] = [];
  const keepFirst = (copies: Y.XmlElement[]) => {
    if (copies.length < 2) return;
    const kept = copies.find(({ _item }) => !isAdded(_item!)) ?? copies[0];
    late.push(...copies.filter((copy) => copy !== kept));
  };
  byId(listBlocks(doc)).forEach(keepFirst);
  removeElements(late.splice(0));
  for (const type of changed.keys()) {
    if (!(type instanceof Y.XmlElement) || type._item!.deleted) continue;
    if (isContainer(type)) {
      keepFirst(contentsOf(type));
      keepFirst(groupsOf(type));
    } else dropLateTexts(type, isAdded);
  }
  removeElements(late);
}

/** Bo'sh satrga ikki kishi birga yoza boshlagan: har biri o'z matn tugunini yaratgan. */
function dropLateTexts(element: Y.XmlElement, isAdded: IsAdded): void {
  const nodes = element.toArray();
  for (let i = nodes.length - 1; i > 0; i--) {
    const pair = [nodes[i - 1], nodes[i]];
    if (!pair.every((node) => node instanceof Y.XmlText)) continue;
    const at = isAdded(pair[1]!._item!) ? i : i - 1;
    element.delete(at, 1);
    nodes.splice(at, 1);
  }
}

function byId(blocks: Block[]): Map<string, Y.XmlElement[]> {
  const groups = new Map<string, Y.XmlElement[]>();
  for (const { id, element } of blocks) {
    const group = groups.get(id);
    if (group) group.push(element);
    else groups.set(id, [element]);
  }
  return groups;
}

/**
 * O'chgan, lekin muallif o'chirmagan narsalar. Harflar qatorining bir qismi bo'lishi mumkin: Yjs uni shu
 * tranzaksiya tugaguncha alohida ushlab turadi, natija faqat uning ichida yaroqli.
 */
function findLost(transaction: Y.Transaction, earlier: Y.Transaction[], own: Deleted): Set<Y.Item> {
  const lost = new Set<Y.Item>();
  Y.iterateDeletedStructs(transaction, own, () => {});
  for (const { deleteSet } of earlier) {
    Y.iterateDeletedStructs(transaction, deleteSet, (struct) => {
      if (struct instanceof Y.Item && !Y.isDeleted(own, struct.id)) lost.add(struct);
    });
  }
  return lost;
}

type Place = { container: Y.XmlElement; content: AnyType };
type Context = { lost: Set<Y.Item>; own: Deleted; isAdded: IsAdded };

class Rescue {
  isRestored = false;
  private readonly lost: Set<Y.Item>;
  private readonly own: Deleted;
  private readonly isAdded: IsAdded;
  /** Bloklarning o'chirilganlari ham */
  private readonly all: Block[];
  private readonly copies: Map<string, Y.XmlElement[]>;
  private readonly live: Map<string, Y.XmlElement>;
  private readonly originals = new Map<string, Y.XmlElement[]>();
  /** Butunicha qaytarilgan bloklar: ularning matni nusxasida bor */
  private readonly returned = new Set<Y.XmlElement>();

  constructor(
    private readonly doc: Y.Doc,
    { lost, own, isAdded }: Context,
  ) {
    this.lost = lost;
    this.own = own;
    this.isAdded = isAdded;
    this.all = listBlocks(doc, true);
    this.copies = byId(this.all);
    this.live = new Map(listBlocks(doc).map((block) => [block.id, block.element]));
  }

  /** Hech qayerda qolmagan bloklar. Atayin o'chirilgan blok ichida yaratilgani qaytmaydi, ko'chirib kirilgani qaytadi. */
  returnBlocks(): void {
    const { live } = this;
    const isMoved = (id: string) => this.copies.get(id)!.length > 1;
    let waiting = this.all.filter(({ element }) => this.lost.has(element._item!));
    let count: number;
    do {
      count = waiting.length;
      waiting = waiting.filter(({ id, element }) => {
        if (live.has(id)) return false;
        const parent = placeOf(element)?.container;
        const liveParent = parent && live.get(idOf(parent));
        if (parent && !liveParent && !isMoved(id)) return true;
        const group = ensureGroup(liveParent ?? rootOf(this.doc));
        group.insert(placeIn(group, element), [this.copy(element) as Y.XmlElement]);
        this.isRestored = true;
        return false;
      });
      // Otasi keyinroq qaytgan bo'lsa, ichidagisi ham endi qaytadi
    } while (waiting.length < count);
  }

  /** Blokning o'zi bor, lekin o'zgarish uning o'chgan nusxasida qolgan: turi, belgilari yoki harflari. */
  returnChanges(): void {
    const parents = new Set([...this.lost].map(({ parent }) => parent as AnyType));
    const places = [...parents].flatMap((node) => {
      const place = placeOf(node);
      if (!place || isGroup(place.content) || this.returned.has(place.container)) return [];
      return [{ node, ...place }];
    });
    for (const place of places) if (place.node === place.content) this.returnLook(place);
    for (const place of places)
      if (place.node instanceof Y.XmlText) this.returnText(place.node, place);
  }

  /** Turi almashgan bo'lsa turi, faqat belgisi (masalan `checked`) o'zgargan bo'lsa o'sha belgi. */
  private returnLook({ container, content }: Place): void {
    const target = this.liveContent(container);
    if (!target || target === content || !(content instanceof Y.XmlElement)) return;
    if (!this.lost.has(content._item!)) {
      for (const [name, item] of content._map) {
        if (!this.lost.has(item)) continue;
        target.setAttribute(name, item.content.getContent().at(-1) as string);
        this.isRestored = true;
      }
      return;
    }
    const original = this.originalOf(content, idOf(container));
    if (!original || isSameLook(original, content) || !isSameLook(original, target)) return;
    const turned = new Y.XmlElement(content.nodeName);
    for (const [name, value] of attributesOf(content)) turned.setAttribute(name, value);
    turned.insert(0, target.toArray().map((node) => node.clone()) as Y.XmlText[]);
    const parent = target.parent as Y.XmlElement;
    parent.insert(parent.toArray().indexOf(target), [turned]);
    removeElements([target]);
    this.isRestored = true;
  }

  private returnText(text: Y.XmlText, { container, content }: Place): void {
    const target = counterpart(text, content, this.liveContent(container));
    if (!target || target === text) return;
    // Mazmunning o'zi ham yo'qolgan: u nusxa, ya'ni harflarining ko'pi ko'chirilgan
    const isDone = this.lost.has(content._item!)
      ? this.returnFromCopy(text, { container, content }, target)
      : this.returnTyped(text, target);
    this.isRestored ||= isDone;
  }

  private returnTyped(from: Y.XmlText, to: Y.XmlText): boolean {
    const runs: { at: number; inserted: string }[] = [];
    let all = '';
    let isRun = false;
    for (const item of itemsOf(from)) {
      if (!(item.content instanceof Y.ContentString)) continue;
      const { str } = item.content;
      const isLost = this.lost.has(item);
      if (isLost && isRun) runs.at(-1)!.inserted += str;
      else if (isLost) runs.push({ at: all.length, inserted: str });
      isRun = isLost;
      all += str;
    }
    for (const { at, inserted } of runs) {
      insertNear(to, { left: all.slice(0, at), right: all.slice(at + inserted.length), inserted });
    }
    return runs.length > 0;
  }

  /** Nusxa olingandan keyin yozilgani asl matn bilan solishtirib topiladi. */
  private returnFromCopy(copy: Y.XmlText, { container, content }: Place, to: Y.XmlText): boolean {
    const original = this.originalOf(content, idOf(container));
    const source = original && atPath(original, pathOf(copy, content));
    const seen = source instanceof Y.XmlText ? textOf(source, (item) => this.isSeen(item)) : '';
    return replayEdit(
      to,
      seen,
      textOf(copy, (item) => this.lost.has(item)),
    );
  }

  /** Nusxa olingan mazmun: muallif uni ko'rib turib o'chirgan. */
  private originalOf(copy: AnyType, id: string): Y.XmlElement | undefined {
    let originals = this.originals.get(id);
    if (!originals) {
      originals = (this.copies.get(id) ?? [])
        .flatMap(itemsOf)
        .filter(this.isSeen)
        .map(nodeOf)
        .filter((node) => node instanceof Y.XmlElement && !isGroup(node)) as Y.XmlElement[];
      this.originals.set(id, originals);
    }
    return originals.find((node) => node !== copy);
  }

  private isSeen = (item: Y.Item) => !this.isAdded(item) && Y.isDeleted(this.own, item.id);

  private liveContent(container: Y.XmlElement): Y.XmlElement | undefined {
    const element = this.live.get(idOf(container));
    return element && contentsOf(element)[0];
  }

  private copy(node: Y.XmlElement | Y.XmlText): typeof node {
    const items = itemsOf(node).filter((item) => !item.deleted || this.lost.has(item));
    if (node instanceof Y.XmlText) return copyText(items);
    if (isContainer(node)) this.returned.add(node);
    const element = new Y.XmlElement(node.nodeName);
    if (isContainer(node)) this.live.set(idOf(node), element);
    for (const [name, value] of attributesOf(node)) element.setAttribute(name, value);
    const children = items
      .map(nodeOf)
      .filter((child) => child !== null)
      // Boshqa joyda turgan ichki blok ikkilanmaydi
      .filter((child) => !isContainer(child) || !this.live.has(idOf(child)));
    element.insert(
      0,
      children.map((child) => this.copy(child)),
    );
    return element;
  }
}

function copyText(items: Y.Item[]): Y.XmlText {
  const text = new Y.XmlText();
  const attributes: Record<string, unknown> = {};
  const delta: { insert: string; attributes: Record<string, unknown> }[] = [];
  for (const { content } of items) {
    if (content instanceof Y.ContentFormat) attributes[content.key] = content.value;
    if (content instanceof Y.ContentString) {
      delta.push({ insert: content.str, attributes: { ...attributes } });
    }
  }
  text.applyDelta(delta);
  return text;
}

const textOf = (text: Y.XmlText, isIncluded: (item: Y.Item) => boolean): string =>
  itemsOf(text)
    .map((item) =>
      item.content instanceof Y.ContentString && isIncluded(item) ? item.content.str : '',
    )
    .join('');

/** Avvalgi qo'shnilaridan eng yaqin tirigidan keyin; topilmasa guruh oxirida. */
function placeIn(group: Y.XmlElement, container: Y.XmlElement): number {
  const siblings = group.toArray().map((node) => idOf(node as Y.XmlElement));
  for (let item = container._item!.left; item; item = item.left) {
    const node = nodeOf(item);
    const at = isContainer(node) ? siblings.indexOf(idOf(node)) : -1;
    if (at >= 0) return at + 1;
  }
  return siblings.length;
}

/** `root` dan `node` gacha tartib raqamlari: jadval katagi yangi nusxada ham o'z katagini topadi. */
function pathOf(node: AnyType, root: AnyType): number[] {
  if (node === root) return [];
  const parent = node.parent!;
  const isDead = node._item!.deleted;
  const siblings = itemsOf(parent).filter((item) => nodeOf(item) && (isDead || !item.deleted));
  return [...pathOf(parent, root), siblings.indexOf(node._item!)];
}

function atPath(root: Y.XmlElement | Y.XmlText, path: number[]): unknown {
  let at: Y.XmlElement | Y.XmlText | null | undefined = root;
  for (const index of path) {
    if (!(at instanceof Y.XmlElement)) return undefined;
    const isDead: boolean = at._item!.deleted;
    at = itemsOf(at)
      .filter((item) => nodeOf(item) && (isDead || !item.deleted))
      .map(nodeOf)[index];
  }
  return at;
}

function counterpart(
  text: Y.XmlText,
  content: AnyType,
  target: Y.XmlElement | undefined,
): Y.XmlText | undefined {
  if (!target) return undefined;
  if (target === content) return neighbourOf(text);
  const path = pathOf(text, content);
  const found = atPath(target, path);
  if (found instanceof Y.XmlText) return found;
  // Bo'sh satrda matn tuguni hali yo'q
  const parent = atPath(target, path.slice(0, -1));
  if (!(parent instanceof Y.XmlElement) || parent.length > 0) return undefined;
  const created = new Y.XmlText();
  parent.insert(0, [created]);
  return created;
}

/** Tugunning o'zi o'chgan, mazmuni esa joyida: matn yonidagi tugunga qo'shiladi. */
function neighbourOf(text: Y.XmlText): Y.XmlText | undefined {
  if (!text._item!.deleted) return text;
  const siblings = itemsOf(text.parent!).filter((item) => !item.deleted || item === text._item);
  const at = siblings.indexOf(text._item!);
  return [siblings[at - 1], siblings[at + 1]]
    .map((item) => item && nodeOf(item))
    .find((node) => node instanceof Y.XmlText);
}

const isSameLook = (one: Y.XmlElement, two: Y.XmlElement): boolean => {
  const look = (element: Y.XmlElement) =>
    JSON.stringify([element.nodeName, attributesOf(element).sort()]);
  return look(one) === look(two);
};
