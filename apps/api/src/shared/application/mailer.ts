export type EmailMessage = { to: string; subject: string; text: string; html?: string };

export abstract class Mailer {
  abstract send(message: EmailMessage): Promise<void>;
}
