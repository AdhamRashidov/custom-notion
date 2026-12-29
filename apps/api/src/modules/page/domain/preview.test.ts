import { CONTENT_FRAGMENT } from '@nova/shared';
import { describe, expect, it } from 'vitest';
import * as Y from 'yjs';
import { previewOf } from './preview.js';

type Spec = { type: string; text?: string; attributes?: Record<string, string>; inner?: Spec[] };

function container({ type, text, attributes = {}, inner }: Spec): Y.XmlElement {
  const block = new Y.XmlElement('blockContainer');
  const content = new Y.XmlElement(type);
  for (const [name, value] of Object.entries(attributes)) content.setAttribute(name, value);
  if (text) content.insert(0, [new Y.XmlText(text)]);
  block.insert(0, [content, ...(inner ? [group(inner)] : [])]);
  return block;
}
function group(specs: Spec[]): Y.XmlElement {
  const element = new Y.XmlElement('blockGroup');
  element.insert(0, specs.map(container));
  return element;
}
function preview(specs: Spec[]) {
  const doc = new Y.Doc();
  doc.getXmlFragment(CONTENT_FRAGMENT).insert(0, [group(specs)]);
  return previewOf(Y.encodeStateAsUpdate(doc));
}

describe('previewOf', () => {
  it("bo'sh bloklarni tashlab, ichkilarini tartibi bilan oladi", () => {
    expect(
      preview([
        { type: 'paragraph' },
        { type: 'heading', text: 'Reja', inner: [{ type: 'paragraph', text: 'Ichki' }] },
        { type: 'checkListItem', text: 'Non', attributes: { checked: 'true' } },
        { type: 'image', attributes: { url: 'https://a.uz/b.png' } },
      ]),
    ).toEqual([
      { type: 'heading', text: 'Reja' },
      { type: 'paragraph', text: 'Ichki' },
      { type: 'checkListItem', text: 'Non', checked: true },
      { type: 'image', text: '', url: 'https://a.uz/b.png' },
    ]);
  });

  it('uzun sahifaning faqat boshini oladi', () => {
    const blocks = preview(
      Array.from({ length: 100 }, () => ({ type: 'paragraph', text: 'a'.repeat(5000) })),
    );
    expect(blocks).toHaveLength(12);
    expect(blocks[0]!.text).toHaveLength(200);
  });
});
