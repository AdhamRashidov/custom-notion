import type { AddressInfo } from 'node:net';
import {
  type ClientMessage,
  CONTENT_FRAGMENT,
  LIVE_PATH,
  type LiveMode,
  type PersonHere,
  type ServerMessage,
} from '@nova/shared';
import { expect, vi } from 'vitest';
import { WebSocket } from 'ws';
import * as Y from 'yjs';
import type { signUp, TestApp } from './helpers.js';

const ORIGIN = 'http://localhost:3000';
const encode = (data: Uint8Array) => Buffer.from(data).toString('base64');
const decode = (text: string) => new Uint8Array(Buffer.from(text, 'base64'));

const WAIT = { timeout: 4_000, interval: 10 };

type User = Awaited<ReturnType<typeof signUp>>;
type Options = { user?: User; workspaceId?: string | null; origin?: string; userId?: string };

/** Brauzerdagi bitta oyna: ulanishi va har sahifa uchun o'z hujjati. */
export class LiveClient {
  readonly messages: ServerMessage[] = [];
  closeCode: number | null = null;
  private readonly socket: WebSocket;

  constructor({ app }: TestApp, { user, origin = ORIGIN }: Options = {}) {
    const { port } = app.getHttpServer().address() as AddressInfo;
    const url = `http://127.0.0.1:${port}`;
    const cookie = user?.agent.jar
      .getCookies({ domain: '127.0.0.1', path: '/', secure: false, script: false })
      .toValueString();
    this.socket = new WebSocket(url.replace('http', 'ws') + LIVE_PATH, {
      headers: { origin, ...(cookie && { cookie }) },
    });
    this.socket.on('message', (data) => {
      const message = JSON.parse(String(data)) as ServerMessage;
      this.messages.push(message);
    });
    this.socket.on('close', (code) => (this.closeCode = code));
    this.socket.on('error', () => {});
  }

  static async open(t: TestApp, options: Options = {}): Promise<LiveClient> {
    const client = new LiveClient(t, options);
    await client.connected();
    const { user, workspaceId = user?.workspace.id ?? null } = options;
    const userId = options.userId ?? user?.id ?? null;
    client.send({ type: 'hello', userId, workspaceId });
    await client.expect('ready');
    return client;
  }

  connected(): Promise<void> {
    return new Promise((resolve, reject) => {
      this.socket.once('open', resolve);
      this.socket.once('error', reject);
    });
  }

  send(message: ClientMessage | string): void {
    this.socket.send(typeof message === 'string' ? message : JSON.stringify(message));
  }

  close(): void {
    this.socket.terminate();
  }

  of<T extends ServerMessage['type']>(type: T) {
    return this.messages.filter((m): m is Extract<ServerMessage, { type: T }> => m.type === type);
  }

  /** Shu turdagi oxirgi xabarni kutadi. */
  async expect<T extends ServerMessage['type']>(
    type: T,
    matches: (message: Extract<ServerMessage, { type: T }>) => boolean = () => true,
  ) {
    return vi.waitFor(() => {
      const found = this.of(type).findLast(matches);
      expect(found, `${type} kelmadi`).toBeDefined();
      return found!;
    }, WAIT);
  }

  async join(pageId: string): Promise<LivePage> {
    const page = new LivePage(this, pageId);
    await page.join();
    return page;
  }
}

/** Sahifa matnini ochib, unga yozib ko'radi. `gone` = sahifa umuman ko'rinmaydi. */
export async function tryToWrite(t: TestApp, pageId: string, user?: User) {
  const client = await LiveClient.open(t, { user });
  try {
    client.send({ type: 'join', pageId, vector: '' });
    const answer = await vi.waitFor(() => {
      const found = client.messages.find(({ type }) => type === 'joined' || type === 'gone');
      expect(found).toBeDefined();
      return found!.type;
    }, WAIT);
    if (answer === 'gone') return 'gone';
    const update = encode(Y.encodeStateAsUpdate(new Y.Doc()));
    client.send({ type: 'edit', pageId, seq: 1, update });
    return await vi.waitFor(() => {
      const found = client.messages.find(({ type }) => type === 'accepted' || type === 'refused');
      expect(found).toBeDefined();
      return found!.type as 'accepted' | 'refused';
    }, WAIT);
  } finally {
    client.close();
  }
}

export class LivePage {
  doc = new Y.Doc();
  private seq = 0;
  private applied = 0;

  constructor(
    readonly client: LiveClient,
    readonly pageId: string,
  ) {
    this.doc.on('update', (update: Uint8Array, origin: unknown) => {
      if (origin !== 'server') this.sendUpdate(update);
    });
  }

  async join(): Promise<LiveMode> {
    const { pageId, client } = this;
    const before = client.messages.length;
    client.send({ type: 'join', pageId, vector: encode(Y.encodeStateVector(this.doc)) });
    const joined = await vi.waitFor(() => {
      const found = client.messages.slice(before).find((m) => m.type === 'joined');
      expect(found).toBeDefined();
      return found as Extract<ServerMessage, { type: 'joined' }>;
    }, WAIT);
    Y.applyUpdate(this.doc, decode(joined.update), 'server');
    return joined.mode;
  }

  /** Kelgan tahrirlarni qo'llab, hujjat matnini qaytaradi. */
  text(): string {
    const { messages } = this.client;
    for (const message of messages.slice(this.applied)) {
      if (message.type !== 'edit' && message.type !== 'accepted') continue;
      if (message.pageId !== this.pageId || !message.update) continue;
      Y.applyUpdate(this.doc, decode(message.update), 'server');
    }
    this.applied = messages.length;
    return this.paragraph()
      .toString()
      .replace(/<[^>]+>/g, '');
  }

  /** Birinchi blokning oxiriga yozadi. */
  type(text: string): void {
    const target = this.paragraph();
    const node = target.length ? (target.get(0) as Y.XmlText) : new Y.XmlText();
    if (!target.length) target.insert(0, [node]);
    node.insert(node.length, text);
  }

  sendUpdate(update: Uint8Array): void {
    this.client.send({
      type: 'edit',
      pageId: this.pageId,
      seq: ++this.seq,
      update: encode(update),
    });
  }

  saved(): Promise<Extract<ServerMessage, { type: 'saved' }>> {
    const { seq } = this;
    return this.client.expect('saved', (m) => m.pageId === this.pageId && m.seq >= seq);
  }

  people = (): PersonHere[] =>
    this.client.of('people').findLast((m) => m.pageId === this.pageId)?.people ?? [];

  /** blockGroup → blockContainer → paragraph */
  private paragraph(): Y.XmlElement {
    const group = this.doc.getXmlFragment(CONTENT_FRAGMENT).get(0) as Y.XmlElement;
    return (group.get(0) as Y.XmlElement).get(0) as Y.XmlElement;
  }
}
