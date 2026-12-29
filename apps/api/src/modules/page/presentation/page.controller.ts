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
  UseInterceptors,
} from '@nestjs/common';
import {
  type CreatePageCommand,
  createPageSchema,
  type MovePageInput,
  movePageSchema,
  type SavePageContentInput,
  savePageContentSchema,
  type UpdatePageInput,
  updatePageSchema,
  type UserDto,
} from '@nova/shared';
import {
  CurrentUser,
  OptionalAuth,
  ViewerId,
} from '../../../shared/presentation/auth.decorators.js';
import { LargeJsonBody } from '../../../shared/presentation/large-json-body.js';
import { IdPipe, ZodPipe } from '../../../shared/presentation/zod.pipe.js';
import { PageContentService } from '../application/page-content.service.js';
import { PageService } from '../application/page.service.js';

@Controller()
export class PageController {
  constructor(
    @Inject(PageService) private readonly pages: PageService,
    @Inject(PageContentService) private readonly contents: PageContentService,
  ) {}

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
    @Body(new ZodPipe(createPageSchema)) input: CreatePageCommand,
    @CurrentUser() user: UserDto,
  ) {
    return this.pages.create(workspaceId, input, user.id);
  }

  @Get('pages/:id')
  @OptionalAuth()
  get(@Param('id', IdPipe) id: string, @ViewerId() viewerId: string | null) {
    return this.pages.get(id, viewerId);
  }

  @Get('pages/:id/surroundings')
  @OptionalAuth()
  surroundings(@Param('id', IdPipe) id: string, @ViewerId() viewerId: string | null) {
    return this.pages.surroundings(id, viewerId);
  }

  @Patch('pages/:id')
  update(
    @Param('id', IdPipe) id: string,
    @Body(new ZodPipe(updatePageSchema)) input: UpdatePageInput,
    @CurrentUser() user: UserDto,
  ) {
    return this.pages.update(id, input, user.id);
  }

  @Get('pages/:id/content')
  @OptionalAuth()
  content(@Param('id', IdPipe) id: string, @ViewerId() viewerId: string | null) {
    return this.contents.get(id, viewerId);
  }

  @Put('pages/:id/content')
  @UseInterceptors(LargeJsonBody('5mb'))
  saveContent(
    @Param('id', IdPipe) id: string,
    @Body(new ZodPipe(savePageContentSchema)) input: SavePageContentInput,
    @CurrentUser() user: UserDto,
  ) {
    return this.contents.save(id, input, user.id);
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
}
