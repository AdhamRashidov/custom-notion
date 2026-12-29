import { Global, Module } from '@nestjs/common';
import { env } from '../../config/env.js';
import { Changes } from '../application/changes.js';
import { Mailer } from '../application/mailer.js';
import { RateLimiter } from '../application/rate-limiter.js';
import { WebUrl } from '../application/web-url.js';
import { DrizzleRateLimiter } from './drizzle-rate-limiter.js';
import { SmtpMailer } from './smtp-mailer.js';

/** Bir nechta context ishlatadigan umumiy xizmatlar. */
@Global()
@Module({
  providers: [
    Changes,
    { provide: Mailer, useClass: SmtpMailer },
    { provide: RateLimiter, useClass: DrizzleRateLimiter },
    {
      provide: WebUrl,
      useValue: { to: (path) => new URL(path, env.WEB_URL).href } satisfies WebUrl,
    },
  ],
  exports: [Changes, Mailer, RateLimiter, WebUrl],
})
export class ServicesModule {}
