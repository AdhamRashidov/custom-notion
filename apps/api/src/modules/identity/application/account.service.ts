import { Inject, Injectable } from '@nestjs/common';
import type { OnboardingInput, SetPasswordInput, UserDto, WorkspaceDto } from '@nova/shared';
import { Changes } from '../../../shared/application/changes.js';
import { RateLimiter } from '../../../shared/application/rate-limiter.js';
import { UnitOfWork } from '../../../shared/application/unit-of-work.js';
import {
  ConflictError,
  NotFoundError,
  RuleViolationError,
} from '../../../shared/domain/domain-error.js';
import { WorkspaceService } from '../../workspace/application/workspace.service.js';
import { PasswordHasher, SessionRepository, UserRepository } from '../domain/ports.js';
import { passwordChangeLimit } from '../domain/rate-limit.js';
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
    @Inject(Changes) private readonly changes: Changes,
    @Inject(UnitOfWork) private readonly uow: UnitOfWork,
  ) {}

  /** Profil va birinchi workspace bitta tranzaksiyada; ikki marta yuborilsa ikkinchisi rad etiladi. */
  async onboard(userId: string, input: OnboardingInput): Promise<WorkspaceDto> {
    const passwordHash = input.password ? await this.hasher.hash(input.password) : null;
    return this.uow.run(async () => {
      const user = await this.lock(userId);
      const done = await this.users.completeOnboarding({
        ...user,
        name: input.name,
        useCase: input.useCase,
        // Mavjud parol faqat setPassword orqali, eskisi tekshirilib almashadi
        passwordHash: user.passwordHash ?? passwordHash,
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
      const { passwordHash: latest } = await this.lock(userId);
      if (latest !== user.passwordHash) throw new ConflictError('Your password was just changed');
      await this.users.update(userId, { passwordHash });
      await this.sessions.removeOthers(userId, sessionId);
      this.changes.publish({ signedOut: userId });
    });
    return toUserDto({ ...user, passwordHash });
  }

  private async assertCanReplace(user: User, sessionId: string, current?: string): Promise<void> {
    const session = await this.sessions.findById(sessionId);
    if (session && canResetPassword(session)) return;
    await this.limiter.consume(passwordChangeLimit(user.id));
    if (!(await this.hasher.verify(current ?? '', user.passwordHash))) {
      throw new RuleViolationError('Your current password is incorrect');
    }
  }

  private async load(userId: string): Promise<User> {
    return this.required(await this.users.findById(userId));
  }

  private async lock(userId: string): Promise<User> {
    return this.required(await this.users.lockById(userId));
  }

  private required(user: User | null): User {
    if (!user) throw new NotFoundError('Account not found');
    return user;
  }
}
