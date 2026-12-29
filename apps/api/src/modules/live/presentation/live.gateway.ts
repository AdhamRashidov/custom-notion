import type { IncomingMessage, Server } from 'node:http';
import type { Duplex } from 'node:stream';
import {
  Inject,
  Injectable,
  Logger,
  type OnApplicationBootstrap,
  type OnModuleDestroy,
} from '@nestjs/common';
import { HttpAdapterHost } from '@nestjs/core';
import { type ClientMessage, LIVE_PATH, LIVE_SIGNED_OUT } from '@nova/shared';
import cookieParser from 'cookie-parser';
import type { Request, Response } from 'express';
import { type WebSocket, WebSocketServer } from 'ws';
import { Changes } from '../../../shared/application/changes.js';
import { WebUrl } from '../../../shared/application/web-url.js';
import { describeError } from '../../../shared/database-error.js';
import { isOwnOrigin } from '../../../shared/presentation/own-origin.js';
import { RequestAuthenticator } from '../../../shared/presentation/request-authenticator.js';
import { ChangeFeedService } from '../application/change-feed.service.js';
import { RoomService } from '../application/room.service.js';
import { Connection, parseMessage } from './connection.js';

const MAX_MESSAGE_BYTES = 8_000_000;
const HELLO_TIMEOUT_MS = 10_000;
/** Next proksisi 30 soniya jim turgan ulanishni uzishi mumkin. */
const PROBE_INTERVAL_MS = 20_000;
const RECHECK_INTERVAL_MS = 60_000;
/** Yopish kodlari: buzuq xabar va serverdagi xato. */
const BAD_MESSAGE = 1008;
const SERVER_ERROR = 1011;

const parseCookies = cookieParser();

/** Brauzerlar bilan doimiy ulanish. Kimligi cookie'dan, huquqi har sahifa uchun alohida tekshiriladi. */
@Injectable()
export class LiveGateway implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly logger = new Logger(LiveGateway.name);
  private readonly sockets = new WebSocketServer({
    noServer: true,
    maxPayload: MAX_MESSAGE_BYTES,
  });
  private readonly connections = new Set<Connection>();
  private readonly timers: NodeJS.Timeout[] = [];

  constructor(
    @Inject(HttpAdapterHost) private readonly http: HttpAdapterHost,
    @Inject(RequestAuthenticator) private readonly requests: RequestAuthenticator,
    @Inject(RoomService) private readonly rooms: RoomService,
    @Inject(ChangeFeedService) private readonly feed: ChangeFeedService,
    @Inject(Changes) private readonly changes: Changes,
    @Inject(WebUrl) private readonly web: WebUrl,
  ) {}

  onApplicationBootstrap(): void {
    const server = this.http.httpAdapter.getHttpServer() as Server;
    server.on('upgrade', (req, socket, head) => this.upgrade(req, socket, head));
    this.sockets.on('connection', (socket, req) => this.accept(socket, req));
    this.changes.subscribe((event) => {
      if ('signedOut' in event) void this.recheckSessions(event.signedOut);
    });
    this.timers.push(
      setInterval(() => this.connections.forEach((c) => c.probe()), PROBE_INTERVAL_MS),
      setInterval(() => void this.recheckAll(), RECHECK_INTERVAL_MS),
    );
  }

  /** Avval ulanishlar yopiladi: matnlar yozilayotganda yangi tahrir kelmasin. */
  onModuleDestroy(): void {
    this.timers.forEach(clearInterval);
    this.sockets.clients.forEach((socket) => socket.terminate());
  }

  private upgrade(req: IncomingMessage, socket: Duplex, head: Buffer): void {
    socket.on('error', () => socket.destroy());
    // WebSocket CORS'ga bo'ysunmaydi: begona sayt foydalanuvchi cookie'si bilan ulana olmasin.
    // Buzuq manzil xato chiqarsa, ushlaydigan hech kim yo'q: butun jarayon to'xtardi
    const [path] = (req.url ?? '').split('?');
    if (path !== LIVE_PATH || !isOwnOrigin(req, this.web)) {
      socket.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n');
      return;
    }
    this.sockets.handleUpgrade(req, socket, head, (ws) => this.sockets.emit('connection', ws, req));
  }

  private accept(socket: WebSocket, req: IncomingMessage): void {
    const fail = (error: unknown) => {
      this.logger.error(`Jonli ulanish xatosi: ${describeError(error)}`);
      connection.close(SERVER_ERROR);
    };
    const connection = new Connection(socket, req, fail);
    this.connections.add(connection);
    const greeting = setTimeout(() => {
      if (!connection.isReady) connection.close(BAD_MESSAGE);
    }, HELLO_TIMEOUT_MS);
    socket.on('error', () => socket.terminate());
    socket.on('pong', () => (connection.isAlive = true));
    socket.on('message', (data) => {
      let message: ClientMessage;
      try {
        message = parseMessage(data);
      } catch {
        return connection.close(BAD_MESSAGE);
      }
      if (!connection.enqueue(() => this.handle(connection, message)))
        connection.close(BAD_MESSAGE);
    });
    socket.on('close', () => {
      clearTimeout(greeting);
      this.connections.delete(connection);
      // Navbatda: hali ochilayotgan sahifaga kirib bo'lgach chiqadi, ro'yxatda "arvoh" qolmaydi
      connection.finish(() => this.forget(connection));
    });
  }

  private async handle(connection: Connection, message: ClientMessage): Promise<void> {
    if (message.type === 'hello') return this.greet(connection, message);
    if (!connection.isReady) return connection.close(BAD_MESSAGE);
    if (!(await connection.sessionCheck)) return;
    switch (message.type) {
      case 'ping':
        return connection.send({ type: 'pong' });
      case 'join':
        return this.rooms.join(connection, message.pageId, message.vector);
      case 'leave':
        return this.rooms.leave(connection, message.pageId);
      case 'edit':
        return this.rooms.edit(connection, message.pageId, message);
      case 'place':
        return this.rooms.place(connection, message.pageId, message.place);
    }
  }

  private async greet(
    connection: Connection,
    { userId, workspaceId }: Extract<ClientMessage, { type: 'hello' }>,
  ): Promise<void> {
    if (connection.isReady) return connection.close(BAD_MESSAGE);
    parseCookies(connection.request as Request, {} as Response, () => {});
    const session = await this.requests.authenticate(connection.request, userId ?? undefined);
    if (userId && !session) return connection.close(LIVE_SIGNED_OUT);
    if (session) {
      connection.signIn(session);
      await this.feed.watch(connection, session.user.email, workspaceId);
    }
    connection.isReady = true;
    connection.send({ type: 'ready' });
  }

  private forget(connection: Connection): void {
    this.rooms.leaveAll(connection);
    this.feed.unwatch(connection);
  }

  private async recheckSessions(userId: string): Promise<void> {
    const own = [...this.connections].filter(({ person }) => person?.id === userId);
    await Promise.all(own.map((connection) => this.recheckSession(connection)));
  }

  /** Natija kelguncha shu ulanishning xabarlari kutib turadi: chiqqandan keyingi tahrir o'tib ketmaydi. */
  private recheckSession(connection: Connection): Promise<boolean> {
    connection.sessionCheck = this.isSignedIn(connection);
    return connection.sessionCheck;
  }

  private async isSignedIn(connection: Connection): Promise<boolean> {
    try {
      if (!connection.session || (await connection.session.isActive())) return true;
      this.forget(connection);
      connection.close(LIVE_SIGNED_OUT);
    } catch (error) {
      this.logger.error(`Sessiya tekshirilmadi: ${describeError(error)}`);
      connection.close(SERVER_ERROR); // brauzer qayta ulanib, saqlanmaganini yuboradi
    }
    return false;
  }

  private async recheckAll(): Promise<void> {
    for (const connection of this.connections) {
      if (!(await this.recheckSession(connection))) continue;
      await this.rooms.recheckAll(connection);
      await this.feed.recheck(connection);
    }
  }
}
