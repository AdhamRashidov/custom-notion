import { randomUUID } from 'node:crypto';
import type { IncomingMessage } from 'node:http';
import { type ClientMessage, clientMessageSchema, type ServerMessage } from '@nova/shared';
import type { WebSocket } from 'ws';
import type { SignedInRequest } from '../../../shared/presentation/request-authenticator.js';
import type { Peer, Person } from '../application/room.service.js';

/** Sekin oynaga yig'ilib qolgan xabarlar shundan oshsa ulanish uziladi: qayta ulansa hammasini oladi. */
const MAX_BUFFERED_BYTES = 20_000_000;
/** Navbatdagi xabarlar. Oddiy oyna bunga yetmaydi, ko'paytirgan odam esa hammani kuttirardi. */
const MAX_QUEUED = 500;
/** Yopilganini tan olmagan ulanish shuncha kutib uziladi. */
const CLOSE_TIMEOUT_MS = 2_000;

/** Bitta oynaning ulanishi. Xabarlari kelgan tartibida, birin-ketin bajariladi. */
export class Connection implements Peer {
  readonly id = randomUUID();
  person: Person | null = null;
  session: SignedInRequest | null = null;
  isReady = false;
  /** Oxirgi sessiya tekshiruvi; false = hisobdan chiqilgan */
  sessionCheck = Promise.resolve(true);
  isAlive = true;
  private queue = Promise.resolve();
  private queued = 0;
  private isClosed = false;

  constructor(
    private readonly socket: WebSocket,
    readonly request: IncomingMessage,
    private readonly onError: (error: unknown) => void,
  ) {}

  signIn(session: SignedInRequest): void {
    this.session = session;
    this.person = { id: session.user.id, name: session.user.name };
  }

  send(message: ServerMessage): void {
    if (this.socket.readyState !== this.socket.OPEN) return;
    if (this.socket.bufferedAmount > MAX_BUFFERED_BYTES) return this.socket.terminate();
    this.socket.send(JSON.stringify(message));
  }

  /** Shundan keyin kelgan va navbatda turgan xabarlar bajarilmaydi. */
  close(code: number): void {
    this.isClosed = true;
    this.socket.close(code);
    setTimeout(() => this.socket.terminate(), CLOSE_TIMEOUT_MS).unref();
  }

  /** Oldingi tekshiruvga javob bermagan ulanish uziladi. */
  probe(): void {
    if (!this.isAlive) return this.socket.terminate();
    this.isAlive = false;
    this.socket.ping();
  }

  /** Navbat to'lgan bo'lsa `false`. */
  enqueue(work: () => Promise<void> | void): boolean {
    if (this.queued >= MAX_QUEUED) return false;
    this.queued++;
    this.queue = this.queue
      .then(() => (this.isClosed ? undefined : work()))
      .catch(this.onError)
      .finally(() => this.queued--);
    return true;
  }

  /** Ulanish uzildi: bajarilayotgan ish tugagach oxirgi marta. */
  finish(work: () => void): void {
    this.isClosed = true;
    this.queue = this.queue.then(work).catch(this.onError);
  }
}

export function parseMessage(data: unknown): ClientMessage {
  return clientMessageSchema.parse(JSON.parse(String(data)));
}
