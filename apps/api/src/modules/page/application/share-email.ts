import type { EmailMessage } from '../../../shared/application/mailer.js';

type Share = { to: string; inviter: string; page: string; url: string };

/** Faqat matn, sababi `inviteEmail` dagidek: nomlarni foydalanuvchi yozadi. */
export const shareEmail = ({ to, inviter, page, url }: Share): EmailMessage => ({
  to,
  subject: `${inviter} shared “${page}” with you on Nova`,
  text: `${inviter} shared the page “${page}” with you.\n\nLog in or sign up with this email address (${to}) to open it:\n${url}`,
});
