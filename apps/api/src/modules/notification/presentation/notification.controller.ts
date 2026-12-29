import { Body, Controller, Get, HttpCode, Inject, Param, Patch, Post, Query } from '@nestjs/common';
import {
  type NotificationFilter,
  notificationFilterSchema,
  type UpdateNotificationInput,
  updateNotificationSchema,
  type UserDto,
} from '@nova/shared';
import { CurrentUser } from '../../../shared/presentation/auth.decorators.js';
import { IdPipe, ZodPipe } from '../../../shared/presentation/zod.pipe.js';
import { NotificationService } from '../application/notification.service.js';

@Controller()
export class NotificationController {
  constructor(@Inject(NotificationService) private readonly notifications: NotificationService) {}

  @Get('workspaces/:workspaceId/notifications')
  list(
    @Param('workspaceId', IdPipe) workspaceId: string,
    @Query('filter', new ZodPipe(notificationFilterSchema.default('all')))
    filter: NotificationFilter,
    @CurrentUser() user: UserDto,
  ) {
    return this.notifications.list(workspaceId, user.id, filter);
  }

  @Post('workspaces/:workspaceId/notifications/read')
  @HttpCode(200)
  readAll(@Param('workspaceId', IdPipe) workspaceId: string, @CurrentUser() user: UserDto) {
    return this.notifications.readAll(workspaceId, user.id);
  }

  @Post('workspaces/:workspaceId/notifications/archive-read')
  @HttpCode(200)
  archiveRead(@Param('workspaceId', IdPipe) workspaceId: string, @CurrentUser() user: UserDto) {
    return this.notifications.archiveRead(workspaceId, user.id);
  }

  @Patch('notifications/:id')
  update(
    @Param('id', IdPipe) id: string,
    @Body(new ZodPipe(updateNotificationSchema)) input: UpdateNotificationInput,
    @CurrentUser() user: UserDto,
  ) {
    return this.notifications.update(id, user.id, input);
  }
}
