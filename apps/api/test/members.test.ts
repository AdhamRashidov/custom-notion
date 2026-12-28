import type { InviteLinkDto, InvitePreviewDto, MembersDto, WorkspaceDto } from '@nova/shared';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { newEmail, signUp, startApp, type TestApp } from './helpers.js';

let t: TestApp;
beforeAll(async () => {
  t = await startApp();
});
afterAll(() => t.app.close());

async function setup() {
  const owner = await signUp(t);
  const path = `/workspaces/${owner.workspace.id}`;
  return {
    owner,
    path,
    invite: (emails: string[], role = 'member', status?: number) =>
      owner.call<{ emailed: boolean }>('post', `${path}/invites`, { emails, role }, status),
    read: () => owner.call<MembersDto>('get', `${path}/members`),
  };
}
type Client = Awaited<ReturnType<typeof signUp>>;
const workspaceNames = async (client: Client) =>
  (await client.call<WorkspaceDto[]>('get', '/workspaces')).map((w) => w.name);
const idOf = async (client: Client) => (await client.call<{ id: string }>('get', '/auth/me')).id;

describe("a'zolar", () => {
  it("hisobi bor odam darrov a'zo bo'ladi, sahifalarni ko'radi va xat oladi", async () => {
    const { owner, path, invite, read } = await setup();
    const guest = await signUp(t);
    await owner.createPage('Umumiy');
    await guest.call('get', `${path}/pages`, undefined, 404);
    expect(await invite([guest.email.toUpperCase(), owner.email])).toEqual({
      invited: 1,
      emailed: true,
    });
    expect(await guest.call('get', `${path}/pages`)).toHaveLength(1);
    const { members, invites } = await read();
    expect(members.map((m) => [m.email, m.role]).sort()).toEqual(
      [
        [owner.email, 'owner'],
        [guest.email, 'member'],
      ].sort(),
    );
    expect(invites).toEqual([]);
    const letter = t.mailer.messages.findLast((m) => m.to === guest.email);
    expect(letter?.text).toContain(`/w/${owner.workspace.id}`);
    const [first] = await owner.call<WorkspaceDto[]>('get', '/workspaces');
    expect(first?.memberCount).toBe(2);
  });

  it("hisobi yo'q odam shu email bilan birinchi marta kirganda qo'shiladi", async () => {
    const { owner, invite, read, path } = await setup();
    const [email, cancelled] = [newEmail(), newEmail()];
    await invite([email, cancelled]);
    await invite([email], 'owner'); // takror taklif faqat rolni yangilaydi
    const { invites } = await read();
    expect(invites).toHaveLength(2);
    const pending = invites.find((i) => i.email === cancelled)!;
    await owner.call('delete', `${path}/invites/${pending.id}`);
    const guest = await signUp(t, undefined, { email });
    expect(await workspaceNames(guest)).toHaveLength(2);
    const other = await signUp(t, undefined, { email: cancelled });
    expect(await workspaceNames(other)).toHaveLength(1);
    const state = await read();
    expect(state.members.find((m) => m.email === email)?.role).toBe('owner');
    expect(state.invites).toEqual([]);
  });

  it("havola: faqat egasi boshqaradi, yangilansa eskisi o'ladi", async () => {
    const { owner, path } = await setup();
    const guest = await signUp(t);
    const link = (enabled: boolean) =>
      owner.call<InviteLinkDto>('put', `${path}/invite-link`, { enabled });
    const { inviteToken: old } = await link(true);
    const { inviteToken: token } = await link(true);
    for (const dead of [old, '%00', 'x'.repeat(5000)]) {
      await guest.call('get', `/invites/${dead}`, undefined, 404);
    }
    const preview = await guest.call<InvitePreviewDto>('get', `/invites/${token}`);
    expect(preview).toEqual({ id: owner.workspace.id, name: owner.workspace.name, memberCount: 1 });
    await guest.call('post', `/invites/${token}`);
    const again = await guest.call<WorkspaceDto>('post', `/invites/${token}`);
    expect(again).toMatchObject({ role: 'member', memberCount: 2 });
    expect((await guest.call<MembersDto>('get', `${path}/members`)).inviteToken).toBeNull();
    await owner.call('post', `/invites/${token}`); // egasining roli tushib ketmaydi
    expect((await owner.call<WorkspaceDto[]>('get', '/workspaces'))[0]?.role).toBe('owner');
    await link(false);
    await guest.call('post', `/invites/${token}`, {}, 404);
  });

  it("oddiy a'zo boshqara olmaydi, lekin chiqib keta oladi; begonaga 404", async () => {
    const { owner, path, invite } = await setup();
    const guest = await signUp(t);
    const stranger = await signUp(t);
    await invite([guest.email]);
    const [ownerId, guestId] = [await idOf(owner), await idOf(guest)];
    const attempts = [
      ['post', '/invites', { emails: [newEmail()], role: 'owner' }],
      ['put', '/invite-link', { enabled: true }],
      ['patch', `/members/${guestId}`, { role: 'owner' }],
      ['delete', `/members/${ownerId}`, undefined],
    ] as const;
    for (const [method, sub, body] of attempts) {
      await guest.call(method, path + sub, body, 403);
      await stranger.call(method, path + sub, body, 404);
    }
    await stranger.call('get', `${path}/members`, undefined, 404);
    await guest.call('delete', `${path}/members/${guestId}`);
    await guest.call('get', `${path}/pages`, undefined, 404);
  });

  it("oxirgi egasi yo'qolmaydi, ikkisi bir vaqtda ketsa ham", async () => {
    const { owner, path, invite } = await setup();
    const guest = await signUp(t);
    await invite([guest.email]);
    const [ownerId, guestId] = [await idOf(owner), await idOf(guest)];
    await owner.call('delete', `${path}/members/${ownerId}`, undefined, 400);
    await owner.call('patch', `${path}/members/${ownerId}`, { role: 'member' }, 400);
    await owner.call('patch', `${path}/members/${guestId}`, { role: 'owner' });
    const leave = (client: Client, id: string) =>
      client.agent.delete(`/api/v1${path}/members/${id}`);
    const results = await Promise.all([leave(owner, ownerId), leave(guest, guestId)]);
    expect(results.map((r) => r.status).sort()).toEqual([200, 400]);
    const stayed = results[0]!.status === 200 ? guest : owner;
    const { members } = await stayed.call<MembersDto>('get', `${path}/members`);
    expect(members.map((m) => m.role)).toEqual(['owner']);
  });

  it("xat ketmasa ham taklif saqlanadi; noto'g'ri email va ortiqcha takliflar rad etiladi", async () => {
    const { invite, read } = await setup();
    await invite(['xato'], 'member', 422);
    await invite([], 'member', 422);
    const original = t.mailer.send;
    t.mailer.send = () => Promise.reject(new Error('smtp down'));
    try {
      expect(await invite([newEmail()])).toEqual({ invited: 1, emailed: false });
    } finally {
      t.mailer.send = original;
    }
    expect((await read()).invites).toHaveLength(1);
    const many = () => Array.from({ length: 20 }, newEmail);
    for (let i = 0; i < 4; i++) await invite(many());
    await invite(many(), 'member', 429);
    await invite([newEmail()]); // rad etilgani kvotani sarflamaydi
  });

  it("nomdagi qator tashlash xatga begona matn qo'sha olmaydi", async () => {
    const { owner, path, invite } = await setup();
    await owner.call('patch', path, { name: 'Acme.\n\nBloklandi:\u2028 http://evil.test' });
    const email = newEmail();
    await invite([email]);
    const letter = t.mailer.messages.findLast((m) => m.to === email);
    expect(letter?.text).toContain('in Acme. Bloklandi: http://evil.test.\n');
  });
});
