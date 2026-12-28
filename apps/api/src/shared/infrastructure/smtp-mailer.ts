import { Injectable, Logger } from '@nestjs/common';
import { createTransport } from 'nodemailer';
import { env } from '../../config/env.js';
import { type EmailMessage, Mailer } from '../application/mailer.js';

@Injectable()
export class SmtpMailer extends Mailer {
  private readonly logger = new Logger(SmtpMailer.name);
  private readonly transport = env.SMTP_URL ? createTransport(env.SMTP_URL) : null;

  async send(message: EmailMessage): Promise<void> {
    if (!this.transport) {
      // Lokal bo'lmagan WEB_URL uchun SMTP_URL majburiy (config/env.ts), bu yo'l faqat dev uchun
      this.logger.warn(`SMTP sozlanmagan. ${message.to} uchun xat: ${message.text}`);
      return;
    }
    await this.transport.sendMail({ from: env.MAIL_FROM, ...message });
  }
}
