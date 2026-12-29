import {
  Inject,
  Injectable,
  Logger,
  type OnApplicationBootstrap,
  type OnApplicationShutdown,
} from '@nestjs/common';
import { describeError } from '../../../shared/database-error.js';
import { UNFINISHED_TTL_MS } from '../domain/file.js';
import { FileRepository } from '../domain/file.repository.js';

const INTERVAL_MS = 60 * 60_000;

/** Yarim yo'lda qolgan yuklashlar workspace joyini band qilib turmasin. */
@Injectable()
export class UnfinishedUploadsCleaner implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly logger = new Logger(UnfinishedUploadsCleaner.name);
  private timer?: NodeJS.Timeout;

  constructor(@Inject(FileRepository) private readonly files: FileRepository) {}

  onApplicationBootstrap(): void {
    this.timer = setInterval(() => void this.cleanQuietly(), INTERVAL_MS).unref();
  }

  onApplicationShutdown(): void {
    clearInterval(this.timer);
  }

  clean(now = Date.now()): Promise<void> {
    return this.files.removeUnfinished(new Date(now - UNFINISHED_TTL_MS));
  }

  private async cleanQuietly(): Promise<void> {
    try {
      await this.clean();
    } catch (error) {
      this.logger.error(`Tugallanmagan yuklashlar o'chirilmadi: ${describeError(error)}`);
    }
  }
}
