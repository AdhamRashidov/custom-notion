import { Inject, Injectable } from '@nestjs/common';
import type { OnboardingInput, SetPasswordInput, UserDto, WorkspaceDto } from '@nova/shared';
import { UnitOfWork } from '../../../shared/application/unit-of-work.js';
import {
  ConflictError,
  NotFoundError,
  RateLimitedError,
  RuleViolationError,
} from '../../../shared/domain/domain-error.js';
import { WorkspaceService } from '../../workspace/application/workspace.service.js';
import { PasswordHasher, RateLimiter, SessionRepository, UserRepository } from '../domain/ports.js';
import { canResetPassword } from '../domain/session.js';
import type { User } from '../domain/user.js';
import { toUserDto } from './user.dto.js';

@Injectable()
export class AccountService {
  constructor(
    @Inject(UserRepository) private readonly users: UserRepository,
    @Inject(SessionRepository) private readonly sessions: SessionRepository,
    @Inject(PasswordHasher) private readonly hasher: PasswordHasher,
    @Inject(RateLimiter) private readonly limiter: RateLimiter,
    @Inject(WorkspaceService) private readonly workspaces: WorkspaceService,
    @Inject(UnitOfWork) private readonly uow: UnitOfWork,
  ) {}

  /** Profil va birinchi workspace bitta tranzaksiyada; ikki marta yuborilsa ikkinchisi rad etiladi. */
  async onboard(userId: string, input: OnboardingInput): Promise<WorkspaceDto> {
    const passwordHash = input.password ? await this.hasher.hash(input.password) : null;
    return this.uow.run(async () => {
      const user = await this.load(userId);
      const done = await this.users.completeOnboarding({
        ...user,
        name: input.name,
        useCase: input.useCase,
        passwordHash: passwordHash ?? user.passwordHash,
        onboardedAt: new Date(),
      });
      if (!done) throw new ConflictError('Your account is already set up');
      return this.workspaces.create(input.workspaceName, userId);
    });
  }

  async rename(userId: string, name: string): Promise<UserDto> {
    await this.users.update(userId, { name });
    return toUserDto(await this.load(userId));
  }

  /** Parol o'zgarganda boshqa barcha qurilmalardan chiqariladi. */
  async setPassword(userId: string, sessionId: string, input: SetPasswordInput): Promise<UserDto> {
    const user = await this.load(userId);
    if (user.passwordHash) await this.assertCanReplace(user, sessionId, input.currentPassword);
    const passwordHash = await this.hasher.hash(input.newPassword);
    await this.uow.run(async () => {
      await this.users.update(userId, { passwordHash });
      await this.sessions.removeOthers(userId, sessionId);
    });
    return toUserDto({ ...user, passwordHash });
  }

  private async assertCanReplace(user: User, sessionId: string, current?: string): Promise<void> {
    const session = await this.sessions.findById(sessionId);
    if (session && canResetPassword(session)) return;
    if (!(await this.limiter.consume(`change-password:${user.id}`, 10, 900_000))) {
      throw new RateLimitedError('Too many attempts. Try again in 15 minutes');
    }
    if (!(await this.hasher.verify(current ?? '', user.passwordHash))) {
      throw new RuleViolationError('Your current password is incorrect');
    }
  }

  private async load(userId: string): Promise<User> {
    const user = await this.users.findById(userId);
    if (!user) throw new NotFoundError('Account not found');
    return user;
  }
}
