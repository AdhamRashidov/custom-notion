import type { EmailMessage } from '../../../shared/application/mailer.js';

type Invitation = { to: string; inviter: string; workspace: string; url: string };

/** Faqat matn: nomlarni foydalanuvchi yozadi, HTML'ga ular begona havola qo'shishi mumkin edi. */
export const inviteEmail = ({ to, inviter, workspace, url }: Invitation): EmailMessage => ({
  to,
  subject: `${inviter} invited you to ${workspace} on Nova`,
  text: `${inviter} invited you to work together in ${workspace}.\n\nLog in or sign up with this email address (${to}) to join:\n${url}`,
});
