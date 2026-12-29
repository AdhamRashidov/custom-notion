import { Controller, Inject, Param, Post } from '@nestjs/common';
import type { UserDto } from '@nova/shared';
import { CurrentUser } from '../../../shared/presentation/auth.decorators.js';
import { IdPipe } from '../../../shared/presentation/zod.pipe.js';
import { DuplicateService } from '../application/duplicate.service.js';

@Controller()
export class DuplicateController {
  constructor(@Inject(DuplicateService) private readonly duplicates: DuplicateService) {}

  @Post('pages/:id/duplicate')
  duplicate(@Param('id', IdPipe) id: string, @CurrentUser() user: UserDto) {
    return this.duplicates.duplicate(id, user.id);
  }
}
