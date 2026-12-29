import { Body, Controller, Get, HttpCode, Inject, Param, Patch, Post, Put } from '@nestjs/common';
import {
  type GeneralAccessInput,
  generalAccessSchema,
  type PersonAccessInput,
  personAccessSchema,
  type SharePageInput,
  sharePageSchema,
  type UserDto,
} from '@nova/shared';
import { CurrentUser } from '../../../shared/presentation/auth.decorators.js';
import { IdPipe, ZodPipe } from '../../../shared/presentation/zod.pipe.js';
import { ShareService } from '../application/share.service.js';

@Controller('pages/:id/share')
export class ShareController {
  constructor(@Inject(ShareService) private readonly service: ShareService) {}

  @Get()
  get(@Param('id', IdPipe) id: string, @CurrentUser() user: UserDto) {
    return this.service.get(id, user.id);
  }

  @Post()
  @HttpCode(200)
  invite(
    @Param('id', IdPipe) id: string,
    @Body(new ZodPipe(sharePageSchema)) input: SharePageInput,
    @CurrentUser() user: UserDto,
  ) {
    return this.service.invite(id, input, user);
  }

  @Patch()
  configure(
    @Param('id', IdPipe) id: string,
    @Body(new ZodPipe(generalAccessSchema)) input: GeneralAccessInput,
    @CurrentUser() user: UserDto,
  ) {
    return this.service.configure(id, input, user.id);
  }

  /** Email manzilda emas, tanada: loglarga tushmaydi. */
  @Put('people')
  setPerson(
    @Param('id', IdPipe) id: string,
    @Body(new ZodPipe(personAccessSchema)) input: PersonAccessInput,
    @CurrentUser() user: UserDto,
  ) {
    return this.service.setPerson(id, input, user.id);
  }
}
