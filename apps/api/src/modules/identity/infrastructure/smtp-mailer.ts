import { Injectable, Logger } from '@nestjs/common';
import { createTransport } from 'nodemailer';
import { env } from '../../../config/env.js';
import { Mailer } from '../domain/ports.js';

@Injectable()
export class SmtpMailer extends Mailer {
  private readonly logger = new Logger(SmtpMailer.name);
  private readonly transport = env.SMTP_URL ? createTransport(env.SMTP_URL) : null;

  async sendCode(email: string, code: string): Promise<void> {
    if (!this.transport) {
      // Lokal bo'lmagan WEB_URL uchun SMTP_URL majburiy (config/env.ts), bu yo'l faqat dev uchun
      this.logger.warn(`SMTP sozlanmagan. ${email} uchun kirish kodi: ${code}`);
      return;
    }
    await this.transport.sendMail({
      from: env.MAIL_FROM,
      to: email,
      subject: `Your Nova code is ${code}`,
      text: `Enter this code to continue: ${code}\n\nIt expires in 10 minutes. If you didn't request it, you can ignore this email.`,
      html: `<p>Enter this code to continue:</p><p style="font-size:28px;font-weight:600;letter-spacing:4px">${code}</p><p style="color:#73726e">It expires in 10 minutes. If you didn't request it, you can ignore this email.</p>`,
    });
  }
}
