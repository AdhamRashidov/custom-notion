import { Schema } from 'prosemirror-model';
import { updateYFragment } from 'y-prosemirror';
import { describe, expect, it } from 'vitest';
import * as Y from 'yjs';
import { alignBlocks } from './align-blocks';

const schema = new Schema({
  nodes: {
    doc: { content: 'blockGroup' },
    blockGroup: { content: 'blockContainer+' },
    blockContainer: { content: 'paragraph blockGroup?', attrs: { id: { default: null } } },
    paragraph: { content: 'text*' },
    text: {},
  },
});

type Tree = [id: string, ...children: Tree[]];
const node = ([id, ...children]: Tree): ReturnType<typeof schema.node> =>
  schema.node('blockContainer', { id }, [
    schema.node('paragraph', null, [schema.text(`text ${id}`)]),
    ...(children.length ? [schema.node('blockGroup', null, children.map(node))] : []),
  ]);
const page = (...trees: Tree[]) =>
  schema.node('doc', null, [schema.node('blockGroup', null, trees.map(node))]);

function edit(before: Tree[], after: Tree[]) {
  const doc = new Y.Doc();
  const fragment = doc.getXmlFragment('content');
  const meta = { mapping: new Map(), isOMark: new Map() };
  const write = (target: ReturnType<typeof page>) =>
    doc.transact(() => {
      alignBlocks(fragment, target, meta.mapping);
      updateYFragment(doc, fragment, target, meta);
    });
  write(page(...before));
  const elements = () => {
    const found = new Map<string, Y.XmlElement>();
    for (const element of fragment.createTreeWalker(() => true)) {
      const id = element instanceof Y.XmlElement && element.getAttribute('id');
      if (id) found.set(id, element as Y.XmlElement);
    }
    return found;
  };
  const old = elements();
  write(page(...after));
  const expected = new Y.Doc();
  updateYFragment(expected, expected.getXmlFragment('content'), page(...after), {
    mapping: new Map(),
    isOMark: new Map(),
  });
  expect(fragment.toString()).toBe(expected.getXmlFragment('content').toString());
  const current = elements();
  return [...old].filter(([id, element]) => current.get(id) === element).map(([id]) => id);
}

describe('alignBlocks', () => {
  it("ko'chirilgan blokdan boshqasi joyida qoladi", () => {
    expect(edit([['a'], ['b'], ['c']], [['b'], ['a'], ['c']])).toHaveLength(2);
    expect(edit([['a'], ['b'], ['c'], ['d']], [['d'], ['a'], ['b'], ['c']])).toEqual([
      'a',
      'b',
      'c',
    ]);
  });
  it("boshiga qo'shilgan blok qolganlarining o'rnini egallamaydi", () => {
    expect(edit([['a'], ['b']], [['n'], ['a'], ['b']])).toEqual(['a', 'b']);
  });
  it('ichiga surilganda ham, chiqarilganda ham', () => {
    expect(edit([['a'], ['b'], ['c']], [['a', ['b']], ['c']])).toEqual(['a', 'c']);
    expect(edit([['a', ['b'], ['c']]], [['a', ['c']], ['b']])).toEqual(['a', 'c']);
  });
});
