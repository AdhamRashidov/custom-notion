import { z } from 'zod';

const email = z.string().trim().toLowerCase().pipe(z.email('Enter a valid email address').max(254));
const newPassword = z.string().min(8, 'Use at least 8 characters').max(128);
const name = z.string().trim().min(1, 'Enter your name').max(80);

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
  password: z.string().min(1, 'Enter your password').max(128),
});
export type PasswordLoginInput = z.infer<typeof passwordLoginSchema>;

export const USE_CASES = ['work', 'personal', 'school'] as const;
export type UseCase = (typeof USE_CASES)[number];

export const onboardingSchema = z.object({
  name,
  /** Ixtiyoriy: parolsiz foydalanuvchi keyin ham email kodi bilan kiradi */
  password: newPassword.optional(),
  useCase: z.enum(USE_CASES),
  workspaceName: z.string().trim().min(1, 'Enter a workspace name').max(80),
});
export type OnboardingInput = z.infer<typeof onboardingSchema>;

export const updateProfileSchema = z.object({ name });
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;

export const setPasswordSchema = z.object({
  currentPassword: z.string().max(128).optional(),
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

/** Email kiritilgandan keyingi qadam. `code` bo'lsa kod allaqachon yuborilgan. */
export type AuthStartDto = { next: 'password' | 'code' };
export type AuthProvidersDto = { google: boolean };
export type SessionDto = {
  id: string;
  userAgent: string | null;
  lastActiveAt: string;
  isCurrent: boolean;
};
