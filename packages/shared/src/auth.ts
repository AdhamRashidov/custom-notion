import { z } from 'zod';
import { emailAddressSchema, nameSchema } from './primitives.js';
import { type WorkspaceDto, workspaceNameSchema } from './workspace.js';

const email = emailAddressSchema;
const PASSWORD_MAX = 128;
const tooLong = `Use at most ${PASSWORD_MAX} characters`;
const newPassword = z.string().min(8, 'Use at least 8 characters').max(PASSWORD_MAX, tooLong);
const name = nameSchema('Enter your name');

export const CODE_LENGTH = 6;
export const CODE_RESEND_SECONDS = 30;

export const emailSchema = z.object({ email });
export type EmailInput = z.infer<typeof emailSchema>;

export const verifyCodeSchema = z.object({
  email,
  code: z
    .string()
    .trim()
    .regex(new RegExp(`^\\d{${CODE_LENGTH}}$`), `Enter the ${CODE_LENGTH}-digit code`),
});
export type VerifyCodeInput = z.infer<typeof verifyCodeSchema>;

export const passwordLoginSchema = z.object({
  email,
  password: z.string().min(1, 'Enter your password').max(PASSWORD_MAX, tooLong),
});
export type PasswordLoginInput = z.infer<typeof passwordLoginSchema>;

export const USE_CASES = ['work', 'personal', 'school'] as const;
export type UseCase = (typeof USE_CASES)[number];

export const onboardingSchema = z.object({
  name,
  /** Ixtiyoriy: parolsiz foydalanuvchi keyin ham email kodi bilan kiradi */
  password: newPassword.optional(),
  useCase: z.enum(USE_CASES),
  workspaceName: workspaceNameSchema,
});
export type OnboardingInput = z.infer<typeof onboardingSchema>;

export const updateProfileSchema = z.object({ name });
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;

export const setPasswordSchema = z.object({
  currentPassword: z.string().max(PASSWORD_MAX, tooLong).optional(),
  newPassword,
});
export type SetPasswordInput = z.infer<typeof setPasswordSchema>;

export type UserDto = {
  id: string;
  name: string;
  email: string;
  onboarded: boolean;
  hasPassword: boolean;
};

/** Shu brauzerda ochiq hisob va uning workspace'lari. */
export type AccountDto = Pick<UserDto, 'id' | 'name' | 'email'> & {
  isCurrent: boolean;
  workspaces: WorkspaceDto[];
};

/** So'rov qaysi hisob nomidan ekani; brauzerda bir nechta hisob ochiq bo'lishi mumkin. */
export const ACTIVE_USER_HEADER = 'x-nova-user';
/** `<img>` va `<video>` sarlavha yubora olmaydi: ularda hisob shu parametrda. */
export const ACTIVE_USER_PARAM = 'user';

/** Email kiritilgandan keyingi qadam. `code` bo'lsa kod allaqachon yuborilgan. */
export type AuthStartDto = { next: 'password' | 'code' };
export type AuthProvidersDto = { google: boolean };
export type SessionDto = {
  id: string;
  userAgent: string | null;
  lastActiveAt: string;
  isCurrent: boolean;
};
