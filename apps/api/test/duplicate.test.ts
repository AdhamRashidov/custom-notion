import {
  CONTENT_FRAGMENT,
  type DatabaseDto,
  type DatabaseSchemaDto,
  fileIdOf,
  filePath,
  type PageDto,
  type ShareDto,
} from '@nova/shared';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import * as Y from 'yjs';
import { PageContentService } from '../src/modules/page/application/page-content.service.js';
import { type Client, PNG, upload } from './files.js';
import { signUp, startApp, type TestApp } from './helpers.js';
import { LiveClient } from './live-client.js';

let t: TestApp;
beforeAll(async () => {
  t = await startApp();
});
afterAll(() => t.app.close());

const duplicate = (user: Client, id: string, status = 201) =>
  user.call<PageDto>('post', `/pages/${id}/duplicate`, undefined, status);
const list = (user: Client, workspaceId = user.workspace.id) =>
  user.call<PageDto[]>('get', `/workspaces/${workspaceId}/pages`);

/** Sahifaga matn va rasm blokini yozadi. */
async function write(user: Client, pageId: string, text: string, imageId?: string) {
  const client = await LiveClient.open(t, { user });
  const page = await client.join(pageId);
  page.type(text);
  if (imageId) {
    const group = page.doc.getXmlFragment(CONTENT_FRAGMENT).get(0) as Y.XmlElement;
    const block = new Y.XmlElement('blockContainer');
    const image = new Y.XmlElement('image');
    block.setAttribute('id', 'rasm');
    image.setAttribute('url', filePath(imageId));
    block.insert(0, [image]);
    group.push([block]);
  }
  await client.expect('accepted');
  return { client, page };
}

async function contentOf(pageId: string): Promise<string> {
  const { state } = await t.app.get(PageContentService).load(pageId);
  const doc = new Y.Doc();
  Y.applyUpdate(doc, state);
  return doc.getXmlFragment(CONTENT_FRAGMENT).toString();
}

describe('sahifa nusxasi', () => {
  it('aslidan keyin turadi: matni, rasmlari, muqovasi va ichki sahifalari bilan', async () => {
    const user = await signUp(t);
    const page = await user.createPage('Reja');
    await user.createPage('Keyingi');
    const child = await user.createPage('Ichki', page.id);
    await user.createPage('Eng ichki', child.id);
    const image = await upload(user, page.id);
    await user.call('patch', `/pages/${page.id}`, { cover: image.id, icon: image.id });
    // Yozilgan zahoti nusxalanadi: oxirgi harflar ham tushishi kerak
    const { client } = await write(user, page.id, 'Salom', image.id);

    const copy = await duplicate(user, page.id);
    client.close();
    expect(copy).toMatchObject({ title: 'Reja (1)', createdBy: user.id, parentId: null });
    expect(await user.titles()).toEqual(['Reja', 'Reja (1)', 'Keyingi']);
    expect(await user.titles(copy.id)).toEqual(['Ichki']);
    const inner = (await list(user)).find((p) => p.parentId === copy.id)!;
    expect(await user.titles(inner.id)).toEqual(['Eng ichki']);

    const text = await contentOf(copy.id);
    expect(text).toContain('Salom');
    const copiedImage = fileIdOf(/url="([^"]+)"/.exec(text)![1]!)!;
    expect(copiedImage).not.toBe(image.id);
    expect(copy).toMatchObject({ cover: copiedImage, icon: copiedImage });

    // Asl sahifa butunlay o'chsa ham nusxaning rasmi qoladi
    await user.call('post', `/pages/${page.id}/trash`);
    await user.call('delete', `/pages/${page.id}`);
    const res = await user.agent.get(filePath(copiedImage)).buffer(true).expect(200);
    expect(PNG.equals(res.body as Buffer)).toBe(true);
    expect((await duplicate(user, copy.id)).title).toBe('Reja (2)');
  });

  it("jadval ustunlari, ko'rinishlari, qatorlari va fayllari bilan nusxalanadi", async () => {
    const user = await signUp(t);
    const page = await user.createPage('Vazifalar');
    await user.call('patch', `/pages/${page.id}`, { kind: 'database' });
    const path = `/databases/${page.id}`;
    await user.call('post', `${path}/properties`, { type: 'text' });
    const { properties } = await user.call<DatabaseSchemaDto>('post', `${path}/properties`, {
      type: 'files',
    });
    const [text, attachments] = properties;
    const row = await user.call<PageDto>('post', `${path}/rows`, {
      title: 'A',
      values: { [text!.id]: 'izoh' },
    });
    const file = await upload(user, row.id);
    const value = { propertyId: attachments!.id, value: [file.id] };
    await user.call('put', `/pages/${row.id}/value`, value);

    const copy = await duplicate(user, page.id);
    const data = await user.call<DatabaseDto>('get', `/databases/${copy.id}`);
    expect(data.properties).toEqual(properties);
    expect(data.views.map((view) => view.id)).toEqual([copy.id]);
    const [[rowId, values]] = Object.entries(data.values) as [
      [string, DatabaseDto['values'][string]],
    ];
    expect(rowId).not.toBe(row.id);
    expect(values[text!.id]).toBe('izoh');
    const [fileId] = values[attachments!.id] as string[];
    expect(fileId).not.toBe(file.id);
    expect(data.files[fileId!]).toMatchObject({ name: file.name, mime: 'image/png' });

    // Bitta qator ham nusxalanadi
    const rowCopy = await duplicate(user, row.id);
    expect(rowCopy).toMatchObject({ parentId: page.id, title: 'A (1)' });
    const original = await user.call<DatabaseDto>('get', path);
    expect(original.values[rowCopy.id]?.[text!.id]).toBe('izoh');
    expect(Object.keys(original.files)).toHaveLength(2);
  });
});

describe('nusxalash huquqi', () => {
  it("faqat ko'rinadigani nusxalanadi, yopiq sahifaning nusxasi ham yopiq", async () => {
    const [owner, member] = await Promise.all([signUp(t), signUp(t)]);
    const base = `/workspaces/${owner.workspace.id}`;
    await owner.call('post', `${base}/invites`, { emails: [member.email], role: 'member' });
    const page = await owner.createPage('Umumiy');
    const secret = await owner.createPage('Sir', page.id);
    await owner.createPage('Sir ichida', secret.id);
    await owner.createPage('Ochiq', page.id);
    await owner.call('patch', `/pages/${secret.id}/share`, { workspace: 'none' });

    const copy = await duplicate(member, page.id);
    const inside = (await list(owner)).filter((p) => p.parentId === copy.id);
    expect(inside.map((p) => p.title)).toEqual(['Ochiq']);

    const hidden = await owner.call<PageDto>('post', `${base}/pages`, {
      title: 'Shaxsiy',
      isPrivate: true,
    });
    await duplicate(member, hidden.id, 404);
    const hiddenCopy = await duplicate(owner, hidden.id);
    expect(hiddenCopy.section).toBe('private');
    expect((await list(member, owner.workspace.id)).map((p) => p.id)).not.toContain(hiddenCopy.id);

    // Yopiq ota ichidan ulashilgan sahifa: nusxasi ildizda, faqat nusxa olgan odamniki
    const shared = await owner.createPage('Ulashilgan', hidden.id);
    await owner.call('post', `/pages/${shared.id}/share`, {
      emails: [member.email],
      level: 'view',
    });
    const mine = await duplicate(member, shared.id);
    expect(mine).toMatchObject({ parentId: null, section: 'private', access: 'full' });
    expect((await list(owner)).map((p) => p.id)).not.toContain(mine.id);
  });

  it("mehmon faqat yoza oladigan joyda nusxalaydi, havola orqali ochiqlik ko'chmaydi", async () => {
    const [owner, guest] = await Promise.all([signUp(t), signUp(t)]);
    const page = await owner.createPage('Loyiha');
    const child = await owner.createPage('Ichki', page.id);
    await owner.call('post', `/pages/${page.id}/share`, {
      emails: [guest.email],
      level: 'content',
    });
    await duplicate(guest, page.id, 403);
    expect((await duplicate(guest, child.id)).parentId).toBe(page.id);

    await owner.call('patch', `/pages/${page.id}/share`, { web: true });
    const copy = await duplicate(owner, page.id);
    expect(copy.isPublic).toBe(false);
    const share = await owner.call<ShareDto>('get', `/pages/${copy.id}/share`);
    expect(share.people.map((person) => person.email)).not.toContain(guest.email);

    await owner.call('post', `/pages/${page.id}/trash`);
    await duplicate(owner, page.id, 400);
  });
});
