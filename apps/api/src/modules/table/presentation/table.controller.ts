import { Body, Controller, Delete, Get, Inject, Param, Patch, Post, Put } from '@nestjs/common';
import {
  type AddPropertyInput,
  addOptionSchema,
  addPropertySchema,
  type AddViewInput,
  addViewSchema,
  type CreateRowCommand,
  createRowSchema,
  type MoveOptionInput,
  moveOptionSchema,
  type MovePropertyInput,
  movePropertySchema,
  type MoveViewInput,
  moveViewSchema,
  type PropertyOption,
  type SetValueInput,
  setValueSchema,
  type SetValuesInput,
  setValuesSchema,
  type UpdateOptionInput,
  updateOptionSchema,
  type UpdatePropertyInput,
  updatePropertySchema,
  type UpdateViewInput,
  updateViewSchema,
  type UserDto,
} from '@nova/shared';
import {
  CurrentUser,
  OptionalAuth,
  ViewerId,
} from '../../../shared/presentation/auth.decorators.js';
import { IdPipe, ZodPipe } from '../../../shared/presentation/zod.pipe.js';
import { TableService } from '../application/table.service.js';

@Controller()
export class TableController {
  constructor(@Inject(TableService) private readonly tables: TableService) {}

  @Get('databases/:id')
  @OptionalAuth()
  get(@Param('id', IdPipe) id: string, @ViewerId() viewerId: string | null) {
    return this.tables.get(id, viewerId);
  }

  @Post('databases/:id/views')
  addView(
    @Param('id', IdPipe) id: string,
    @Body(new ZodPipe(addViewSchema)) input: AddViewInput,
    @CurrentUser() user: UserDto,
  ) {
    return this.tables.addView(id, input, user.id);
  }

  @Patch('databases/:id/views/:viewId')
  configureView(
    @Param('id', IdPipe) id: string,
    @Param('viewId', IdPipe) viewId: string,
    @Body(new ZodPipe(updateViewSchema)) input: UpdateViewInput,
    @CurrentUser() user: UserDto,
  ) {
    return this.tables.configureView(id, viewId, input, user.id);
  }

  @Post('databases/:id/views/:viewId/move')
  moveView(
    @Param('id', IdPipe) id: string,
    @Param('viewId', IdPipe) viewId: string,
    @Body(new ZodPipe(moveViewSchema)) input: MoveViewInput,
    @CurrentUser() user: UserDto,
  ) {
    return this.tables.moveView(id, viewId, input, user.id);
  }

  @Delete('databases/:id/views/:viewId')
  removeView(
    @Param('id', IdPipe) id: string,
    @Param('viewId', IdPipe) viewId: string,
    @CurrentUser() user: UserDto,
  ) {
    return this.tables.removeView(id, viewId, user.id);
  }

  @Post('databases/:id/rows')
  createRow(
    @Param('id', IdPipe) id: string,
    @Body(new ZodPipe(createRowSchema)) input: CreateRowCommand,
    @CurrentUser() user: UserDto,
  ) {
    return this.tables.createRow(id, input, user.id);
  }

  @Put('databases/:id/values')
  setValues(
    @Param('id', IdPipe) id: string,
    @Body(new ZodPipe(setValuesSchema)) input: SetValuesInput,
    @CurrentUser() user: UserDto,
  ) {
    return this.tables.setValues(id, input, user.id);
  }

  @Put('pages/:id/value')
  setValue(
    @Param('id', IdPipe) id: string,
    @Body(new ZodPipe(setValueSchema)) input: SetValueInput,
    @CurrentUser() user: UserDto,
  ) {
    return this.tables.setValue(id, input, user.id);
  }

  @Post('databases/:id/properties')
  addProperty(
    @Param('id', IdPipe) id: string,
    @Body(new ZodPipe(addPropertySchema)) input: AddPropertyInput,
    @CurrentUser() user: UserDto,
  ) {
    return this.tables.addProperty(id, input, user.id);
  }

  @Patch('databases/:id/properties/:propertyId')
  updateProperty(
    @Param('id', IdPipe) id: string,
    @Param('propertyId', IdPipe) propertyId: string,
    @Body(new ZodPipe(updatePropertySchema)) input: UpdatePropertyInput,
    @CurrentUser() user: UserDto,
  ) {
    return this.tables.updateProperty(id, propertyId, input, user.id);
  }

  @Post('databases/:id/properties/:propertyId/move')
  moveProperty(
    @Param('id', IdPipe) id: string,
    @Param('propertyId', IdPipe) propertyId: string,
    @Body(new ZodPipe(movePropertySchema)) input: MovePropertyInput,
    @CurrentUser() user: UserDto,
  ) {
    return this.tables.moveProperty(id, propertyId, input, user.id);
  }

  @Delete('databases/:id/properties/:propertyId')
  removeProperty(
    @Param('id', IdPipe) id: string,
    @Param('propertyId', IdPipe) propertyId: string,
    @CurrentUser() user: UserDto,
  ) {
    return this.tables.removeProperty(id, propertyId, user.id);
  }

  @Post('databases/:id/properties/:propertyId/options')
  addOption(
    @Param('id', IdPipe) id: string,
    @Param('propertyId', IdPipe) propertyId: string,
    @Body(new ZodPipe(addOptionSchema)) input: PropertyOption,
    @CurrentUser() user: UserDto,
  ) {
    return this.tables.addOption(id, propertyId, input, user.id);
  }

  @Patch('databases/:id/properties/:propertyId/options/:optionId')
  updateOption(
    @Param('id', IdPipe) id: string,
    @Param('propertyId', IdPipe) propertyId: string,
    @Param('optionId', IdPipe) optionId: string,
    @Body(new ZodPipe(updateOptionSchema)) input: UpdateOptionInput,
    @CurrentUser() user: UserDto,
  ) {
    return this.tables.updateOption(id, propertyId, optionId, input, user.id);
  }

  @Post('databases/:id/properties/:propertyId/options/:optionId/move')
  moveOption(
    @Param('id', IdPipe) id: string,
    @Param('propertyId', IdPipe) propertyId: string,
    @Param('optionId', IdPipe) optionId: string,
    @Body(new ZodPipe(moveOptionSchema)) input: MoveOptionInput,
    @CurrentUser() user: UserDto,
  ) {
    return this.tables.moveOption(id, propertyId, optionId, input, user.id);
  }

  @Delete('databases/:id/properties/:propertyId/options/:optionId')
  removeOption(
    @Param('id', IdPipe) id: string,
    @Param('propertyId', IdPipe) propertyId: string,
    @Param('optionId', IdPipe) optionId: string,
    @CurrentUser() user: UserDto,
  ) {
    return this.tables.removeOption(id, propertyId, optionId, user.id);
  }
}
