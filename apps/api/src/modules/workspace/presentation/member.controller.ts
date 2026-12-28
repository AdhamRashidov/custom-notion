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
  type InviteInput,
  inviteLinkSchema,
  type InviteLinkInput,
  inviteSchema,
  memberRoleSchema,
  type MemberRoleInput,
  type UserDto,
} from '@nova/shared';
import { CurrentUser } from '../../../shared/presentation/auth.decorators.js';
import { IdPipe, ZodPipe } from '../../../shared/presentation/zod.pipe.js';
import { MemberService } from '../application/member.service.js';

@Controller()
export class MemberController {
  constructor(@Inject(MemberService) private readonly service: MemberService) {}

  @Get('workspaces/:id/members')
  list(@Param('id', IdPipe) id: string, @CurrentUser() user: UserDto) {
    return this.service.list(id, user.id);
  }

  @Patch('workspaces/:id/members/:memberId')
  changeRole(
    @Param('id', IdPipe) id: string,
    @Param('memberId', IdPipe) memberId: string,
    @Body(new ZodPipe(memberRoleSchema)) { role }: MemberRoleInput,
    @CurrentUser() user: UserDto,
  ) {
    return this.service.changeRole(id, memberId, role, user.id);
  }

  @Delete('workspaces/:id/members/:memberId')
  remove(
    @Param('id', IdPipe) id: string,
    @Param('memberId', IdPipe) memberId: string,
    @CurrentUser() user: UserDto,
  ) {
    return this.service.remove(id, memberId, user.id);
  }

  @Post('workspaces/:id/invites')
  invite(
    @Param('id', IdPipe) id: string,
    @Body(new ZodPipe(inviteSchema)) input: InviteInput,
    @CurrentUser() user: UserDto,
  ) {
    return this.service.invite(id, input, user);
  }

  @Delete('workspaces/:id/invites/:inviteId')
  cancelInvite(
    @Param('id', IdPipe) id: string,
    @Param('inviteId', IdPipe) inviteId: string,
    @CurrentUser() user: UserDto,
  ) {
    return this.service.cancelInvite(id, inviteId, user.id);
  }

  @Put('workspaces/:id/invite-link')
  setLink(
    @Param('id', IdPipe) id: string,
    @Body(new ZodPipe(inviteLinkSchema)) { enabled }: InviteLinkInput,
    @CurrentUser() user: UserDto,
  ) {
    return this.service.setLink(id, enabled, user.id);
  }

  @Get('invites/:token')
  preview(@Param('token') token: string) {
    return this.service.preview(token);
  }

  @Post('invites/:token')
  @HttpCode(200)
  join(@Param('token') token: string, @CurrentUser() user: UserDto) {
    return this.service.join(token, user.id);
  }
}
