import type { EmailMessage } from '../../../shared/application/mailer.js';

const FOOTER = "It expires in 10 minutes. If you didn't request it, you can ignore this email.";

export const codeEmail = (to: string, code: string): EmailMessage => ({
  to,
  subject: `Your Nova code is ${code}`,
  text: `Enter this code to continue: ${code}\n\n${FOOTER}`,
  html: `<p>Enter this code to continue:</p><p style="font-size:28px;font-weight:600;letter-spacing:4px">${code}</p><p style="color:#73726e">${FOOTER}</p>`,
});
