import type { PageDto, PagePreviews } from '@nova/shared';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { signUp, startApp, type TestApp } from './helpers.js';
import { LiveClient } from './live-client.js';

let t: TestApp;
beforeAll(async () => {
  t = await startApp();
});
afterAll(() => t.app.close());

it("kartadagi matn faqat shu database'ning ochiq qatorlaridan keladi", async () => {
  const user = await signUp(t);
  const database = await user.createPage('Vazifalar');
  await user.call('patch', `/pages/${database.id}`, { kind: 'database' });
  const row = await user.call<PageDto>('post', `/databases/${database.id}/rows`, {}, 201);
  const outside = await user.createPage('Boshqa');
  const client = await LiveClient.open(t, { user });
  for (const [id, text] of [
    [row.id, 'Qator matni'],
    [outside.id, 'Maxfiy'],
  ] as const) {
    (await client.join(id)).type(text);
    await client.expect('accepted');
  }
  const path = `/pages/${database.id}/previews`;
  const previews = await user.call<PagePreviews>('post', path, { ids: [row.id, outside.id] });
  expect(Object.keys(previews)).toEqual([row.id]);
  // Hali bazaga tushmagan matn ham ko'rinadi
  expect(previews[row.id]![0]!.text).toContain('Qator matni');

  const stranger = await signUp(t);
  await stranger.call('post', path, { ids: [row.id] }, 404);
});
