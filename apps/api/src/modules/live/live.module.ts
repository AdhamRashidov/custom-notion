import { Module } from '@nestjs/common';
import { IdentityModule } from '../identity/identity.module.js';
import { PageModule } from '../page/page.module.js';
import { WorkspaceModule } from '../workspace/workspace.module.js';
import { ChangeFeedService } from './application/change-feed.service.js';
import { RoomService } from './application/room.service.js';
import { LiveGateway } from './presentation/live.gateway.js';

/** Birga tahrirlash va jonli yangilanish. */
@Module({
  imports: [IdentityModule, PageModule, WorkspaceModule],
  providers: [RoomService, ChangeFeedService, LiveGateway],
})
export class LiveModule {}
