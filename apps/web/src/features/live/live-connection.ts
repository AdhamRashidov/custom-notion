import { type ClientMessage, LIVE_PATH, LIVE_SIGNED_OUT, type ServerMessage } from '@nova/shared';

type Identity = { userId: string | null; workspaceId: string | null };
type Listener = {
  /** Ulandi (yoki qayta ulandi): server bu oyna haqida hali hech narsa bilmaydi */
  onReady?: () => void;
  onLost?: () => void;
  onMessage?: (message: ServerMessage) => void;
  onSignedOut?: () => void;
};

const MIN_RETRY_MS = 500;
const MAX_RETRY_MS = 10_000;
const PING_INTERVAL_MS = 20_000;
/** Tarmoq jimgina uzilgan bo'lsa brauzer buni o'zi sezmaydi. */
const PONG_TIMEOUT_MS = 8_000;

/** Oynaning server bilan yagona ulanishi. Uzilsa o'zi qayta ulanadi. */
class LiveConnection {
  private readonly listeners = new Set<Listener>();
  private identity: Identity | null = null;
  private socket: WebSocket | null = null;
  private ready = false;
  private attempts = 0;
  private retryTimer: number | undefined;
  private pingTimer: number | undefined;
  private pongTimer: number | undefined;

  get isReady(): boolean {
    return this.ready;
  }
  get userId(): string | null {
    return this.identity?.userId ?? null;
  }

  /** Kim va qaysi workspace'da. Shu chaqirilmaguncha ulanish ochilmaydi. */
  identify(identity: Identity): void {
    const { userId, workspaceId } = this.identity ?? {};
    if (userId === identity.userId && workspaceId === identity.workspaceId) return;
    if (!this.identity) window.addEventListener('online', () => this.reconnectNow());
    this.identity = identity;
    this.reconnectNow();
  }

  listen(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => void this.listeners.delete(listener);
  }

  send(message: ClientMessage): void {
    this.socket?.send(JSON.stringify(message));
  }

  private reconnectNow(): void {
    this.attempts = 0;
    this.drop();
    this.open();
  }

  private open(): void {
    if (!this.identity) return;
    const url = new URL(LIVE_PATH, window.location.href);
    url.protocol = url.protocol.replace('http', 'ws');
    const socket = new WebSocket(url);
    this.socket = socket;
    const { identity } = this;
    socket.onopen = () => this.send({ type: 'hello', ...identity });
    socket.onmessage = ({ data }) => {
      if (this.socket === socket) this.receive(JSON.parse(data as string) as ServerMessage);
    };
    socket.onclose = ({ code }) => {
      if (this.socket !== socket) return;
      this.drop();
      if (code === LIVE_SIGNED_OUT) this.listeners.forEach((l) => l.onSignedOut?.());
      else this.retry();
    };
    this.pingTimer = window.setInterval(() => this.ping(), PING_INTERVAL_MS);
  }

  private receive(message: ServerMessage): void {
    window.clearTimeout(this.pongTimer);
    this.pongTimer = undefined;
    if (message.type === 'ready') {
      this.ready = true;
      this.attempts = 0;
      this.listeners.forEach((l) => l.onReady?.());
    } else {
      this.listeners.forEach((l) => l.onMessage?.(message));
    }
  }

  private ping(): void {
    if (!this.ready || this.pongTimer) return;
    this.send({ type: 'ping' });
    this.pongTimer = window.setTimeout(() => this.reconnectNow(), PONG_TIMEOUT_MS);
  }

  private drop(): void {
    window.clearTimeout(this.retryTimer);
    window.clearInterval(this.pingTimer);
    window.clearTimeout(this.pongTimer);
    this.pongTimer = undefined;
    const { socket, ready } = this;
    this.socket = null;
    this.ready = false;
    socket?.close();
    if (ready) this.listeners.forEach((l) => l.onLost?.());
  }

  /** Server qayta ishga tushganda hamma bir lahzada yopirilmasligi uchun vaqt tasodifiy. */
  private retry(): void {
    const limit = Math.min(MIN_RETRY_MS * 2 ** this.attempts++, MAX_RETRY_MS);
    this.retryTimer = window.setTimeout(() => this.open(), limit * (0.5 + Math.random() / 2));
  }
}

export const live = new LiveConnection();
