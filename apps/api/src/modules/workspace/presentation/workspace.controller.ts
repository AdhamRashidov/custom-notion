import { Body, Controller, Get, Inject, Param, Patch, Post } from '@nestjs/common';
import { type UserDto, type WorkspaceInput, workspaceInputSchema } from '@nova/shared';
import { CurrentUser } from '../../../shared/presentation/auth.decorators.js';
import { IdPipe, ZodPipe } from '../../../shared/presentation/zod.pipe.js';
import { WorkspaceService } from '../application/workspace.service.js';

@Controller('workspaces')
export class WorkspaceController {
  constructor(@Inject(WorkspaceService) private readonly service: WorkspaceService) {}

  @Get()
  list(@CurrentUser() user: UserDto) {
    return this.service.list(user.id);
  }

  @Post()
  create(
    @Body(new ZodPipe(workspaceInputSchema)) input: WorkspaceInput,
    @CurrentUser() user: UserDto,
  ) {
    return this.service.create(input.name, user.id);
  }

  @Patch(':id')
  rename(
    @Param('id', IdPipe) id: string,
    @Body(new ZodPipe(workspaceInputSchema)) input: WorkspaceInput,
    @CurrentUser() user: UserDto,
  ) {
    return this.service.rename(id, input.name, user.id);
  }
}
