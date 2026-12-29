import { Module } from '@nestjs/common';
import { PageModule } from '../page/page.module.js';
import { NotificationService } from './application/notification.service.js';
import { NotificationRepository } from './domain/notification.repository.js';
import { DrizzleNotificationRepository } from './infrastructure/drizzle-notification.repository.js';
import { NotificationController } from './presentation/notification.controller.js';

/** Inbox: kimga nima haqida xabar kelgani. */
@Module({
  imports: [PageModule],
  controllers: [NotificationController],
  providers: [
    NotificationService,
    { provide: NotificationRepository, useClass: DrizzleNotificationRepository },
  ],
  exports: [NotificationService],
})
export class NotificationModule {}
