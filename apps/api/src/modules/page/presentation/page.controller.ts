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
} from '@nestjs/common';
import {
  type CreatePageCommand,
  createPageSchema,
  type MovePageInput,
  movePageSchema,
  type UpdatePageInput,
  updatePageSchema,
  type UserDto,
  type PageIdsInput,
  pageIdsSchema,
} from '@nova/shared';
import {
  CurrentUser,
  OptionalAuth,
  ViewerId,
} from '../../../shared/presentation/auth.decorators.js';
import { IdPipe, ZodPipe } from '../../../shared/presentation/zod.pipe.js';
import { PageContentService } from '../application/page-content.service.js';
import { PagePeopleService } from '../application/page-people.service.js';
import { PageService } from '../application/page.service.js';

@Controller()
export class PageController {
  constructor(
    @Inject(PageService) private readonly pages: PageService,
    @Inject(PagePeopleService) private readonly people: PagePeopleService,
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

  /** O'qish amali: ro'yxat uzun bo'lgani uchun POST */
  @Post('pages/:id/previews')
  @HttpCode(200)
  @OptionalAuth()
  previews(
    @Param('id', IdPipe) id: string,
    @Body(new ZodPipe(pageIdsSchema)) { ids }: PageIdsInput,
    @ViewerId() viewerId: string | null,
  ) {
    return this.contents.previews(id, ids, viewerId);
  }

  /** Person ustuniga tanlash mumkin bo'lganlar */
  @Get('pages/:id/people')
  candidates(@Param('id', IdPipe) id: string, @CurrentUser() user: UserDto) {
    return this.people.candidates(id, user.id);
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

  @Post('pages/trash')
  @HttpCode(200)
  trashAll(@Body(new ZodPipe(pageIdsSchema)) { ids }: PageIdsInput, @CurrentUser() user: UserDto) {
    return this.pages.trashAll(ids, user.id);
  }

  @Post('pages/restore')
  @HttpCode(200)
  restoreAll(
    @Body(new ZodPipe(pageIdsSchema)) { ids }: PageIdsInput,
    @CurrentUser() user: UserDto,
  ) {
    return this.pages.restoreAll(ids, user.id);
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
