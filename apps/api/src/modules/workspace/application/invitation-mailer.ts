import { Inject, Injectable, Logger } from '@nestjs/common';
import type { UserDto } from '@nova/shared';
import { type EmailMessage, Mailer } from '../../../shared/application/mailer.js';

export const displayName = (user: UserDto) => user.name || user.email;

/** Taklif xatlari. Xat ketmasa ham taklif amal qiladi: bu xato emas, `false` bilan bildiriladi. */
@Injectable()
export class InvitationMailer {
  private readonly logger = new Logger(InvitationMailer.name);

  constructor(@Inject(Mailer) private readonly mailer: Mailer) {}

  async send(messages: EmailMessage[]): Promise<boolean> {
    const results = await Promise.allSettled(messages.map((message) => this.mailer.send(message)));
    const failed = results.filter((r) => r.status === 'rejected');
    for (const { reason } of failed) this.logger.error(`Taklif xati ketmadi: ${String(reason)}`);
    return failed.length === 0;
  }
}
