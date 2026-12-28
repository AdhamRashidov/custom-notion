import type { UserDto } from '@nova/shared';
import type { User } from '../domain/user.js';

export function toUserDto(user: User): UserDto {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    onboarded: user.onboardedAt !== null,
    hasPassword: user.passwordHash !== null,
  };
}
