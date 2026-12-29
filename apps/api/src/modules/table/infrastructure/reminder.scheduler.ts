import {
  type BeforeApplicationShutdown,
  Inject,
  Injectable,
  Logger,
  type OnApplicationBootstrap,
} from '@nestjs/common';
import { describeError } from '../../../shared/database-error.js';
import { ReminderService } from '../application/reminder.service.js';

const INTERVAL_MS = 5_000;

/** Navbat bazada turadi: server o'chib turganda vaqti kelganlari yoqilishi bilan yuboriladi. */
@Injectable()
export class ReminderScheduler implements OnApplicationBootstrap, BeforeApplicationShutdown {
  private readonly logger = new Logger(ReminderScheduler.name);
  private timer?: NodeJS.Timeout;
  private running: Promise<void> | null = null;

  constructor(@Inject(ReminderService) private readonly reminders: ReminderService) {}

  onApplicationBootstrap(): void {
    this.run();
    this.timer = setInterval(() => this.run(), INTERVAL_MS).unref();
  }

  /** Boshlangan yuborish baza ulanishi yopilishidan oldin tugaydi. */
  async beforeApplicationShutdown(): Promise<void> {
    clearInterval(this.timer);
    await this.running;
  }

  private run(): void {
    this.running ??= this.reminders
      .sendDue()
      .catch((error) => this.logger.error(`Eslatmalar tekshirilmadi: ${describeError(error)}`))
      .finally(() => (this.running = null));
  }
}
