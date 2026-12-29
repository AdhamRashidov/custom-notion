import type { AccessLevel } from '@nova/shared';
import type { EmailMessage } from '../../../shared/application/mailer.js';

type Share = { to: string; inviter: string; page: string; level: AccessLevel; url: string };

const ABILITIES: Record<AccessLevel, string> = {
  view: 'read it',
  content: 'edit its content',
  edit: 'edit it',
  full: 'edit it and share it with others',
};

/** Faqat matn, sababi `inviteEmail` dagidek: nomlarni foydalanuvchi yozadi. */
export const shareEmail = ({ to, inviter, page, level, url }: Share): EmailMessage => ({
  to,
  subject: `${inviter} shared “${page}” with you on Nova`,
  text: `${inviter} shared the page “${page}” with you. You can ${ABILITIES[level]}.\n\nLog in or sign up with this email address (${to}) to open it:\n${url}`,
});
