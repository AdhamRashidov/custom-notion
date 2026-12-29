import { randomUUID } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import {
  type AddPropertyInput,
  convertValues,
  type CreateRowCommand,
  type DatabaseDto,
  type DatabaseSchemaDto,
  type MovePropertyInput,
  type PageDto,
  type PropertyOption,
  type PropertyType,
  type PropertyValue,
  type SetValueInput,
  type UpdateOptionInput,
  type UpdatePropertyInput,
  type UpdateViewInput,
  valueSchema,
} from '@nova/shared';
import { Changes } from '../../../shared/application/changes.js';
import { UnitOfWork } from '../../../shared/application/unit-of-work.js';
import { NotFoundError } from '../../../shared/domain/domain-error.js';
import { PageService } from '../../page/application/page.service.js';
import type { Table } from '../domain/table.js';
import { TableRepository } from '../domain/table.repository.js';

/** Database'ning ustunlari va qatorlari. Sahifa sifatidagi hamma narsa (ruxsat, trash) PageService'da. */
@Injectable()
export class TableService {
  constructor(
    @Inject(TableRepository) private readonly tables: TableRepository,
    @Inject(PageService) private readonly pages: PageService,
    @Inject(Changes) private readonly changes: Changes,
    @Inject(UnitOfWork) private readonly uow: UnitOfWork,
  ) {}

  async get(id: string, userId: string | null): Promise<DatabaseDto> {
    assertDatabase(await this.pages.get(id, userId));
    const [table, values, visible] = await Promise.all([
      this.tables.find(id),
      this.tables.values(id),
      this.pages.visibleChildIds(id, userId),
    ]);
    const shown = Object.entries(values).filter(([rowId]) => visible.has(rowId));
    return { ...table.snapshot, values: Object.fromEntries(shown) };
  }

  addProperty(id: string, input: AddPropertyInput, userId: string) {
    return this.change(id, userId, (table) => table.addProperty(input));
  }

  updateProperty(
    id: string,
    propertyId: string,
    { name, type }: UpdatePropertyInput,
    userId: string,
  ) {
    return this.change(id, userId, async (table) => {
      if (name) table.renameProperty(propertyId, name);
      if (type) await this.changeType(id, table, propertyId, type);
    });
  }

  moveProperty(id: string, propertyId: string, { afterId }: MovePropertyInput, userId: string) {
    return this.change(id, userId, (table) => table.moveProperty(propertyId, afterId));
  }

  removeProperty(id: string, propertyId: string, userId: string) {
    return this.change(id, userId, async (table) => {
      table.removeProperty(propertyId);
      const cells = await this.tables.column(id, propertyId);
      await this.tables.setColumn(
        propertyId,
        cells.map(({ rowId }) => ({ rowId, value: undefined })),
      );
    });
  }

  addOption(id: string, propertyId: string, option: PropertyOption, userId: string) {
    return this.change(id, userId, (table) => table.addOption(propertyId, option));
  }

  updateOption(
    id: string,
    propertyId: string,
    optionId: string,
    changes: UpdateOptionInput,
    userId: string,
  ) {
    return this.change(id, userId, (table) => table.updateOption(propertyId, optionId, changes));
  }

  removeOption(id: string, propertyId: string, optionId: string, userId: string) {
    return this.change(id, userId, (table) => table.removeOption(propertyId, optionId));
  }

  configureView(id: string, changes: UpdateViewInput, userId: string) {
    return this.change(id, userId, (table) => table.configureView(changes));
  }

  async createRow(
    databaseId: string,
    { title, values, atStart }: CreateRowCommand,
    userId: string,
  ): Promise<PageDto> {
    const { workspaceId, kind } = await this.pages.get(databaseId, userId);
    assertDatabase({ kind });
    return this.uow.run(async () => {
      const row = await this.pages.create(
        workspaceId,
        { parentId: databaseId, title, icon: null, kind: 'page', isPrivate: false },
        userId,
      );
      await this.writeValues(databaseId, row.id, values);
      this.publish(workspaceId, databaseId);
      if (!atStart) return row;
      return this.pages.move(row.id, { parentId: databaseId, afterId: null }, userId);
    });
  }

  /** Sahifaning tahrirlangan vaqti ham yangilanadi. */
  setValue(rowId: string, { propertyId, value }: SetValueInput, userId: string): Promise<PageDto> {
    return this.uow.run(async () => {
      const row = await this.pages.touch(rowId, userId, 'content');
      if (!row.parentId) throw new NotFoundError('Property not found');
      await this.writeValues(row.parentId, rowId, { [propertyId]: value });
      this.publish(row.workspaceId, row.parentId);
      return row;
    });
  }

  private publish(workspaceId: string, databaseId: string): void {
    this.changes.publish({ workspaceId, change: { kind: 'database', databaseId } });
  }

  private async writeValues(databaseId: string, rowId: string, values: Record<string, unknown>) {
    const entries = Object.entries(values);
    if (entries.length === 0) return;
    const table = await this.tables.lock(databaseId, 'read');
    const checked = entries.map(([propertyId, value]): [string, PropertyValue | null] => [
      propertyId,
      valueSchema(table.property(propertyId)).parse(value),
    ]);
    await this.tables.setValues(rowId, Object.fromEntries(checked));
  }

  private async changeType(id: string, table: Table, propertyId: string, type: PropertyType) {
    const property = table.property(propertyId);
    if (property.type === type) return;
    const cells = await this.tables.column(id, propertyId);
    const { options, values } = convertValues(
      property,
      type,
      cells.map((cell) => cell.value),
      randomUUID,
    );
    table.changeType(propertyId, type, options);
    await this.tables.setColumn(
      propertyId,
      cells.map(({ rowId }, i) => ({ rowId, value: values[i] })),
    );
  }

  private change(
    id: string,
    userId: string,
    apply: (table: Table) => void | Promise<void>,
  ): Promise<DatabaseSchemaDto> {
    return this.uow.run(async () => {
      const page = await this.pages.touch(id, userId, 'edit');
      assertDatabase(page);
      const table = await this.tables.lock(id, 'write');
      await apply(table);
      await this.tables.save(id, table);
      this.publish(page.workspaceId, id);
      return table.snapshot;
    });
  }
}

function assertDatabase({ kind }: Pick<PageDto, 'kind'>): void {
  if (kind !== 'database') throw new NotFoundError('Database not found');
}
