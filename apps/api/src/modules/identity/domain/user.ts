import { randomUUID } from 'node:crypto';
import type { UseCase } from '@nova/shared';

export type User = {
  id: string;
  name: string;
  email: string;
  passwordHash: string | null;
  useCase: UseCase | null;
  onboardedAt: Date | null;
};

/** Email egaligi tasdiqlangandan keyin yaratiladi; qolgani onboarding'da to'ldiriladi. */
export function createUser(email: string, name = ''): User {
  return { id: randomUUID(), name, email, passwordHash: null, useCase: null, onboardedAt: null };
}
