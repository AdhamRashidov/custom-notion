import 'reflect-metadata';
import { randomInt, randomUUID } from 'node:crypto';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import type { PageDto, UserDto, WorkspaceDto } from '@nova/shared';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/bootstrap.js';
import { type EmailMessage, Mailer } from '../src/shared/application/mailer.js';
import {
  GoogleOAuth,
  type OAuthProfile,
  type OAuthRequest,
} from '../src/modules/identity/domain/ports.js';

/** Email o'rniga oxirgi kodni eslab qoladi. */
export class FakeMailer extends Mailer {
  readonly codes = new Map<string, string>();
  readonly messages: EmailMessage[] = [];
  sent = 0;
  async send(message: EmailMessage): Promise<void> {
    this.sent++;
    this.messages.push(message);
    const code = /\b\d{6}\b/.exec(message.subject)?.[0];
    if (code) this.codes.set(message.to, code);
  }
}

export class FakeGoogle extends GoogleOAuth {
  readonly enabled = true;
  profile: OAuthProfile = { subject: '', email: '', name: '' };
  async start() {
    const request = { state: 's', nonce: 'n', codeVerifier: 'v' };
    return { url: 'https://accounts.google.com/fake', request };
  }
  async finish(query: string, request: OAuthRequest): Promise<OAuthProfile> {
    if (new URLSearchParams(query).get('state') !== request.state) throw new Error('state');
    return this.profile;
  }
}

export type TestApp = { app: NestExpressApplication; mailer: FakeMailer; google: FakeGoogle };

export async function startApp(): Promise<TestApp> {
  const mailer = new FakeMailer();
  const google = new FakeGoogle();
  const ref = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(Mailer)
    .useValue(mailer)
    .overrideProvider(GoogleOAuth)
    .useValue(google)
    .compile();
  const app = ref.createNestApplication<NestExpressApplication>({
    logger: ['error'],
    bodyParser: false,
  });
  configureApp(app);
  await app.listen(0, '127.0.0.1');
  return { app, mailer, google };
}

type Method = 'get' | 'post' | 'patch' | 'put' | 'delete';

export const newEmail = () => `${randomUUID()}@example.com`;

/** Har bir klient alohida IP'dan keladi, shunda bitta testning limitlari boshqasiga ta'sir qilmaydi. */
export const newIp = () => `10.${randomInt(256)}.${randomInt(256)}.${randomInt(256)}`;

/** Cookie'larni saqlaydigan brauzer; proksi ortidagi kabi IP'si X-Forwarded-For da keladi. */
export const browser = ({ app }: TestApp, ip = newIp()) =>
  request.agent(app.getHttpServer()).set('X-Forwarded-For', ip);

/** Kod bilan kirib, onboarding'dan o'tgan foydalanuvchi klienti. */
export async function signUp(
  t: TestApp,
  password?: string,
  { agent = browser(t), email = newEmail() } = {},
) {
  await agent.post('/api/v1/auth/start').send({ email }).expect(200);
  const code = t.mailer.codes.get(email);
  await agent.post('/api/v1/auth/code/verify').send({ email, code }).expect(200);
  const profile = { name: 'Test', password, useCase: 'work', workspaceName: 'Test Space' };
  await agent.post('/api/v1/auth/onboarding').send(profile).expect(201);
  const call = async <T>(method: Method, path: string, body?: object, status?: number) => {
    const res = await agent[method](`/api/v1${path}`).send(body);
    const expected = status ?? (res.status < 300 ? res.status : 200);
    if (res.status !== expected) {
      throw new Error(`${method} ${path}: ${res.status} ${JSON.stringify(res.body)}`);
    }
    return (res.body as { data: T }).data;
  };
  const { id } = await call<UserDto>('get', '/auth/me');
  const [workspace] = await call<WorkspaceDto[]>('get', '/workspaces');
  const base = `/workspaces/${workspace!.id}`;
  return {
    id,
    agent,
    email,
    call,
    workspace: workspace!,
    createPage: (title: string, parentId: string | null = null) =>
      call<PageDto>('post', `${base}/pages`, { title, parentId }),
    createInside: (parentId: string, workspacePath = base) =>
      call<PageDto>('post', `${workspacePath}/pages`, { parentId }),
    titles: async (parentId: string | null = null) =>
      (await call<PageDto[]>('get', `${base}/pages`))
        .filter((p) => p.parentId === parentId)
        .map((p) => p.title),
    trashTitles: async () => (await call<PageDto[]>('get', `${base}/trash`)).map((p) => p.title),
  };
}
