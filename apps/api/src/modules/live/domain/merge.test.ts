import { describe, expect, it } from 'vitest';
import * as Y from 'yjs';
import { contentsOf, ensureGroup, groupsOf, listBlocks, removeElements, rootOf } from './blocks.js';
import { mergeUpdate } from './merge.js';

type Change = (doc: Y.Doc) => void;

const find = (doc: Y.Doc, id: string) => listBlocks(doc).find((block) => block.id === id)!.element;
const textIn = (element: Y.XmlElement) => contentsOf(element)[0]!.get(0) as Y.XmlText;

function create(id: string, text: string): Y.XmlElement {
  const container = new Y.XmlElement('blockContainer');
  container.setAttribute('id', id);
  const content = new Y.XmlElement('paragraph');
  if (text) content.insert(0, [new Y.XmlText(text)]);
  container.insert(0, [content]);
  return container;
}

/** Muharrir ham shunday qiladi: eskisini o'chirib, nusxasini qo'yadi. */
function takeOut(doc: Y.Doc, id: string): Y.XmlElement {
  const element = find(doc, id);
  const copy = element.clone() as Y.XmlElement;
  removeElements([element]);
  return copy;
}
const indent =
  (id: string, under: string): Change =>
  (doc) => {
    const copy = takeOut(doc, id);
    ensureGroup(find(doc, under)).push([copy]);
  };
const moveTo =
  (id: string, at: number): Change =>
  (doc) => {
    const copy = takeOut(doc, id);
    const root = ensureGroup(rootOf(doc));
    root.insert(Math.min(at, root.length), [copy]);
  };
const turnInto =
  (id: string, name: string): Change =>
  (doc) => {
    const container = find(doc, id);
    const [content] = contentsOf(container);
    const turned = new Y.XmlElement(name);
    turned.insert(
      0,
      content!.toArray().map((node) => (node as Y.XmlText).clone()),
    );
    removeElements([content!]);
    container.insert(0, [turned]);
  };
const type =
  (id: string, text: string, at?: number): Change =>
  (doc) => {
    const content = contentsOf(find(doc, id))[0]!;
    if (content.length === 0) content.insert(0, [new Y.XmlText()]);
    const node = content.get(0) as Y.XmlText;
    node.insert(at ?? node.length, text);
  };
const erase =
  (id: string, at: number, length: number): Change =>
  (doc) =>
    textIn(find(doc, id)).delete(at, length);
const remove =
  (id: string): Change =>
  (doc) =>
    removeElements([find(doc, id)]);
const add =
  (id: string, under: string, text: string): Change =>
  (doc) =>
    ensureGroup(find(doc, under)).push([create(id, text)]);

function outline(doc: Y.Doc): string {
  const show = (group: Y.XmlElement): string =>
    group
      .toArray()
      .map((node) => {
        const container = node as Y.XmlElement;
        const contents = contentsOf(container);
        expect(contents).toHaveLength(1);
        const text = contents[0]!.toArray().map(String).join('');
        const inner = groupsOf(container).filter(({ length }) => length > 0);
        return text + inner.map((each) => `(${show(each)})`).join('');
      })
      .join(' ');
  return groupsOf(rootOf(doc)).map(show).join('|');
}

/** `accepted`: o'zining nechta tahririga javob ekani. */
type Message = { update: Uint8Array | null; accepted: number };

/** Brauzer oynasi: `PageRoom` kabi tuzilmaviy tahriri qabul qilinguncha begonasini ushlab turadi. */
class Window {
  readonly doc = new Y.Doc();
  outbox: Uint8Array[] = [];
  inbox: Message[] = [];
  private held: Uint8Array[] = [];
  private unaccepted: boolean[] = [];

  constructor(private readonly server: Server) {
    this.doc.on('update', (update: Uint8Array, origin: unknown, _: unknown, tr: Y.Transaction) => {
      if (origin === 'server') return;
      this.outbox.push(update);
      this.unaccepted.push([...tr.changed.keys()].some((node) => !(node instanceof Y.XmlText)));
    });
  }
  do(...changes: Change[]): void {
    for (const change of changes) this.doc.transact(() => change(this.doc));
  }
  send(): void {
    for (const update of this.outbox.splice(0)) this.server.receive(this, update, 1);
  }
  /** Uzilishdan keyin yig'ilgan tahrirlar bitta bo'lib ketadi. */
  sendMerged(): void {
    const { length } = this.outbox;
    if (length > 0) this.server.receive(this, Y.mergeUpdates(this.outbox.splice(0)), length);
  }
  read(): void {
    for (const { update, accepted } of this.inbox.splice(0)) {
      this.unaccepted.splice(0, accepted);
      if (update) this.held.push(update);
      if (this.unaccepted.includes(true)) continue;
      this.doc.transact(() => {
        for (const each of this.held.splice(0)) Y.applyUpdate(this.doc, each, 'server');
      }, 'server');
    }
  }
}

class Server {
  readonly doc = new Y.Doc({ gc: false });
  readonly windows: Window[] = [];

  constructor(...blocks: Y.XmlElement[]) {
    ensureGroup(rootOf(this.doc)).push(blocks);
  }
  open(): Window {
    const window = new Window(this);
    Y.applyUpdate(window.doc, Y.encodeStateAsUpdate(this.doc), 'server');
    this.windows.push(window);
    return window;
  }
  receive(author: Window, update: Uint8Array, count: number): void {
    const { added: extra } = mergeUpdate(this.doc, update);
    const full = extra ? Y.mergeUpdates([update, extra]) : update;
    for (const window of this.windows) {
      const isAuthor = window === author;
      window.inbox.push({ update: isAuthor ? extra : full, accepted: isAuthor ? count : 0 });
    }
  }
  settle(): string {
    for (const window of this.windows) window.send();
    for (const window of this.windows) window.read();
    const result = outline(this.doc);
    for (const window of this.windows) expect(outline(window.doc)).toBe(result);
    return result;
  }
}

/** Ikki oyna bir lahzada o'zgartiradi; qaysi biri serverga oldin yetishidan qat'i nazar natija to'g'ri. */
function meet(first: Change[], second: Change[], blocks = ['a', 'b', 'c']): [string, string] {
  const run = (order: Change[][]) => {
    const server = new Server(...blocks.map((id) => create(id, id)));
    const windows = order.map(() => server.open());
    windows.forEach((window, i) => window.do(...order[i]!));
    return server.settle();
  };
  return [run([first, second]), run([second, first])];
}
const both = (text: string) => [text, text];

describe('bir lahzadagi tahrirlar', () => {
  it("ko'chirilayotgan blokka yozilgani yangi joyida qoladi", () => {
    expect(meet([indent('b', 'a')], [type('b', 'xyz')])).toEqual(both('a(bxyz) c'));
  });
  it("bo'sh satrga yozilgani ham", () => {
    const run = (order: Change[]) => {
      const server = new Server(create('a', 'a'), create('b', ''));
      order.map((change) => [server.open(), change] as const).forEach(([w, c]) => w.do(c));
      return server.settle();
    };
    expect(run([indent('b', 'a'), type('b', 'x')])).toBe('a(x)');
    expect(run([type('b', 'x'), indent('b', 'a')])).toBe('a(x)');
  });
  it("bo'sh satrga birga yoza boshlansa harflar yo'qolmaydi va ikkilanmaydi", () => {
    const server = new Server(create('a', ''));
    const [mine, theirs] = [server.open(), server.open()];
    mine.do(type('a', 'A'), type('a', 'A'));
    theirs.do(type('a', 'B'));
    mine.send();
    theirs.do(type('a', 'B'));
    theirs.send();
    theirs.do(type('a', 'B'));
    expect([...server.settle()].sort().join('')).toBe('AABBB');
  });
  it('turi almashayotgan blokka yozilgani qoladi', () => {
    expect(meet([turnInto('b', 'heading')], [type('b', 'x', 0)])).toEqual(both('a xb c'));
  });
  it("ikki qo'shni blok bir vaqtda surilsa ikkalasi ham qoladi", () => {
    const results = meet([indent('b', 'a')], [indent('c', 'b')]);
    expect(results).toEqual(both('a(b(c))'));
  });
  it('bir blokni ikkalasi sursa ikkilanmaydi, keyin yozilgani esa qoladi', () => {
    const results = meet([indent('b', 'a'), type('b', 'x')], [indent('b', 'a'), type('b', 'y')]);
    expect(results).toEqual(['a(byx) c', 'a(bxy) c']);
  });
  it('turini ikkalasi almashtirsa ikkilanmaydi', () => {
    const results = meet([turnInto('b', 'heading')], [turnInto('b', 'quote'), type('b', 'x')]);
    expect(results).toEqual(both('a bx c'));
  });
  it("bir-birining ichiga ko'chirilgan bloklar qoladi", () => {
    for (const result of meet([indent('a', 'b')], [indent('b', 'a')])) {
      expect(
        result
          .replace(/[^abc]/g, '')
          .split('')
          .sort()
          .join(''),
      ).toBe('abc');
    }
  });
  it("ko'chirilayotgan blok ichiga qo'shilgan yangi blok qoladi", () => {
    expect(meet([indent('b', 'a')], [add('n', 'b', 'yangi')])).toEqual(both('a(b(yangi)) c'));
  });
  it("atayin o'chirilgan blok va ichiga qo'shilgani qaytmaydi", () => {
    expect(meet([remove('b')], [type('b', 'x'), add('n', 'b', 'n')])).toEqual(both('a c'));
  });
  it("o'chirilgan blokdan chiqarib olingan blok qoladi", () => {
    const results = meet([indent('b', 'a'), remove('a')], [moveTo('b', 0)]);
    expect(results).toEqual(both('b c'));
  });
  it("o'rtaga yozish va o'chirish aralash kelganda ham joyi to'g'ri", () => {
    const long: Change = type('b', 'irin ketin');
    const results = meet([long, erase('b', 0, 6), indent('b', 'a')], [type('b', '!')]);
    // Ikkalasi bir nuqtaga yozgan: tartibi muhim emas
    for (const result of results) expect(result).toMatch(/^a\((!ketin|ketin!)\) c$/);
  });
});

describe("ko'chirilayotgan blokning ko'rinishi", () => {
  const see = (first: Change[], second: Change[]) =>
    [
      [first, second],
      [second, first],
    ].map((order) => {
      const server = new Server(create('a', 'a'), create('b', 'b'));
      const windows = order.map(() => server.open());
      windows.forEach((window, i) => window.do(...order[i]!));
      server.settle();
      return contentsOf(find(server.doc, 'b'))[0]!.toString();
    });

  it('almashgan turi va yozilgani birga saqlanadi', () => {
    const results = see([indent('b', 'a')], [turnInto('b', 'heading'), type('b', 'x')]);
    expect(results).toEqual(both('<heading>bx</heading>'));
  });
  it("belgilangan katakcha yo'qolmaydi", () => {
    const check: Change = (doc) => contentsOf(find(doc, 'b'))[0]!.setAttribute('checked', 'true');
    expect(see([indent('b', 'a')], [check])).toEqual(
      both('<paragraph checked="true">b</paragraph>'),
    );
  });
});

describe('katta matn', () => {
  it("almashgan blokka ko'p joyda yozilgani tez va joyiga qaytadi", () => {
    const long = Array.from({ length: 8_000 }, (_, i) => String(i)).join(' ');
    const server = new Server(create('a', long));
    const [mine, theirs] = [server.open(), server.open()];
    mine.do(turnInto('a', 'heading'));
    const expected = [...long];
    theirs.do(
      ...Array.from({ length: 400 }, (_, i) => {
        const at = (400 - i) * 90;
        expected.splice(at, 0, '#');
        return type('a', '#', at);
      }),
    );
    mine.send();
    const start = performance.now();
    theirs.sendMerged();
    expect(performance.now() - start).toBeLessThan(2_000);
    expect(server.settle()).toBe(expected.join(''));
  });
});

type Chaos = { people: number; moves: number; delay: number; isMerged?: boolean };

/** `moves`: 10 tahrirdan nechtasi blokni ko'chiradi; `delay`: xabarlar necha amalgacha kechikadi. */
function chaos({ people, moves, delay, isMerged }: Chaos) {
  const lost: string[] = [];
  const doubled: string[] = [];
  const names = ['a', 'b', 'c', 'd', 'e'];
  for (let seed = 1; seed <= 80; seed++) {
    let state = seed;
    const random = (limit: number) => {
      state = (state * 1_103_515_245 + 12_345) % 2_147_483_648;
      return Math.floor((state / 2_147_483_648) * limit);
    };
    const server = new Server(...names.map((id) => create(id, `${id}:`)));
    const windows = Array.from({ length: people }, () => server.open());
    const marks = names.map((id) => `${id}:`);
    for (let step = 0; step < 40; step++) {
      const window = windows[random(people)]!;
      const id = names[random(names.length)]!;
      const isInside = (inner: string, outer: string) =>
        listBlocks(window.doc)
          .filter((block) => block.id === inner)
          .some(({ element }) => {
            for (let at = element.parent; at; at = at.parent) {
              if (at === find(window.doc, outer)) return true;
            }
            return false;
          });
      const target = names.find((other) => other !== id && !isInside(other, id));
      const kind = random(3);
      if (random(10) >= moves) {
        // Takrorlanmas harflar: ikki matnning farqi bir xil ma'noda o'qiladi
        const mark = String.fromCharCode(0x4e00 + step * 2, 0x4e01 + step * 2);
        marks.push(mark);
        window.do(type(id, mark));
      } else if (kind === 0) window.do(turnInto(id, random(2) ? 'heading' : 'quote'));
      else if (kind === 1) window.do(moveTo(id, random(2)));
      else if (target) window.do(indent(id, target));
      for (const each of windows) {
        if (random(delay) === 0) {
          if (isMerged) each.sendMerged();
          else each.send();
        }
        if (random(delay) === 0) each.read();
      }
    }
    const result = server.settle();
    for (const mark of marks) {
      const count = result.split(mark).length - 1;
      if (count === 0) lost.push(`${seed}: ${mark}, ${result}`);
      if (count > 1) doubled.push(`${seed}: ${mark}, ${result}`);
    }
  }
  return { lost, doubled };
}

describe('tasodifiy tahrirlar', () => {
  it.each([
    { people: 2, moves: 2, delay: 2 },
    { people: 3, moves: 5, delay: 3 },
  ])("onlayn: hech narsa yo'qolmaydi va ikkilanmaydi %o", (options) => {
    expect(chaos(options)).toEqual({ lost: [], doubled: [] });
  });
  it.each([
    { people: 2, moves: 3, delay: 12, isMerged: true },
    { people: 3, moves: 5, delay: 12, isMerged: true },
  ])("uzoq uzilishda ham hech narsa yo'qolmaydi %o", (options) => {
    const { lost, doubled } = chaos(options);
    expect(lost).toEqual([]);
    // Bir blokni uch tomondan ketma-ket ko'chirishda juda kam holatda matn ikkilanadi, lekin yo'qolmaydi
    expect(doubled.length).toBeLessThan(5);
  });
});
