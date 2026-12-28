import {
  Inject,
  Injectable,
  Logger,
  type OnApplicationBootstrap,
  type OnApplicationShutdown,
} from '@nestjs/common';
import { lt } from 'drizzle-orm';
import { describeError } from '../../../shared/database-error.js';
import { Database } from '../../../shared/infrastructure/database/database.js';
import { authCodes, rateLimits, sessions } from '../../../shared/infrastructure/database/schema.js';

const INTERVAL_MS = 60 * 60_000;

/** Muddati o'tgan qatorlar hech qayerda ishlatilmaydi, faqat jadvalni shishiradi. */
@Injectable()
export class ExpiredRowsCleaner implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly logger = new Logger(ExpiredRowsCleaner.name);
  private timer?: NodeJS.Timeout;

  constructor(@Inject(Database) private readonly db: Database) {}

  onApplicationBootstrap(): void {
    this.timer = setInterval(() => void this.cleanQuietly(), INTERVAL_MS).unref();
  }

  onApplicationShutdown(): void {
    clearInterval(this.timer);
  }

  async clean(now = new Date()): Promise<void> {
    await this.db.client.delete(sessions).where(lt(sessions.expiresAt, now));
    await this.db.client.delete(authCodes).where(lt(authCodes.expiresAt, now));
    await this.db.client.delete(rateLimits).where(lt(rateLimits.resetsAt, now));
  }

  private async cleanQuietly(): Promise<void> {
    try {
      await this.clean();
    } catch (error) {
      this.logger.error(`Tozalash bajarilmadi: ${describeError(error)}`);
    }
  }
}
