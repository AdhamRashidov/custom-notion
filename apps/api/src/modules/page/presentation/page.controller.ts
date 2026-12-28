import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Inject,
  Param,
  Patch,
  Post,
  Put,
} from '@nestjs/common';
import {
  createPageSchema,
  type MovePageInput,
  movePageSchema,
  type UpdatePageInput,
  updatePageSchema,
  type UserDto,
} from '@nova/shared';
import type { z } from 'zod';
import { CurrentUser } from '../../../shared/presentation/auth.decorators.js';
import { IdPipe, ZodPipe } from '../../../shared/presentation/zod.pipe.js';
import { PageService } from '../application/page.service.js';

@Controller()
export class PageController {
  constructor(@Inject(PageService) private readonly pages: PageService) {}

  @Get('workspaces/:workspaceId/pages')
  list(@Param('workspaceId', IdPipe) workspaceId: string, @CurrentUser() user: UserDto) {
    return this.pages.list(workspaceId, user.id);
  }

  @Get('workspaces/:workspaceId/trash')
  listTrash(@Param('workspaceId', IdPipe) workspaceId: string, @CurrentUser() user: UserDto) {
    return this.pages.listTrash(workspaceId, user.id);
  }

  @Post('workspaces/:workspaceId/pages')
  create(
    @Param('workspaceId', IdPipe) workspaceId: string,
    @Body(new ZodPipe(createPageSchema)) input: z.output<typeof createPageSchema>,
    @CurrentUser() user: UserDto,
  ) {
    return this.pages.create(workspaceId, input, user.id);
  }

  @Get('pages/:id')
  get(@Param('id', IdPipe) id: string, @CurrentUser() user: UserDto) {
    return this.pages.get(id, user.id);
  }

  @Patch('pages/:id')
  update(
    @Param('id', IdPipe) id: string,
    @Body(new ZodPipe(updatePageSchema)) input: UpdatePageInput,
    @CurrentUser() user: UserDto,
  ) {
    return this.pages.update(id, input, user.id);
  }

  @Post('pages/:id/move')
  @HttpCode(200)
  move(
    @Param('id', IdPipe) id: string,
    @Body(new ZodPipe(movePageSchema)) input: MovePageInput,
    @CurrentUser() user: UserDto,
  ) {
    return this.pages.move(id, input, user.id);
  }

  @Post('pages/:id/trash')
  @HttpCode(200)
  trash(@Param('id', IdPipe) id: string, @CurrentUser() user: UserDto) {
    return this.pages.trash(id, user.id);
  }

  @Post('pages/:id/restore')
  @HttpCode(200)
  restore(@Param('id', IdPipe) id: string, @CurrentUser() user: UserDto) {
    return this.pages.restore(id, user.id);
  }

  @Delete('pages/:id')
  remove(@Param('id', IdPipe) id: string, @CurrentUser() user: UserDto) {
    return this.pages.remove(id, user.id);
  }

  @Put('pages/:id/favorite')
  favorite(@Param('id', IdPipe) id: string, @CurrentUser() user: UserDto) {
    return this.pages.setFavorite(id, true, user.id);
  }

  @Delete('pages/:id/favorite')
  unfavorite(@Param('id', IdPipe) id: string, @CurrentUser() user: UserDto) {
    return this.pages.setFavorite(id, false, user.id);
  }
}
