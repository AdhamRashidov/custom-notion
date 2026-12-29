import { randomUUID } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import {
  type AddPropertyInput,
  type AddViewInput,
  convertValues,
  defaultStatus,
  type CreateRowCommand,
  type DatabaseDto,
  type DatabaseSchemaDto,
  isFileId,
  type MoveOptionInput,
  type MovePropertyInput,
  type MoveViewInput,
  type PageDto,
  type Property,
  type PropertyOption,
  type PropertyType,
  readValue,
  type RowValues,
  type SetValueInput,
  type SetValuesInput,
  type UpdateOptionInput,
  type UpdatePropertyInput,
  type UpdateViewInput,
  valueSchema,
} from '@nova/shared';
import { Changes } from '../../../shared/application/changes.js';
import { UnitOfWork } from '../../../shared/application/unit-of-work.js';
import { NotFoundError } from '../../../shared/domain/domain-error.js';
import { FileService } from '../../file/application/file.service.js';
import { PageService } from '../../page/application/page.service.js';
import { MemberService } from '../../workspace/application/member.service.js';
import { assignedPeople, filteredPeople, type WrittenValues } from '../domain/cell-effects.js';
import { ReminderRepository } from '../domain/reminder.repository.js';
import type { Table } from '../domain/table.js';
import { TableRepository } from '../domain/table.repository.js';
import { CellEffectsService, type CellWrite } from './cell-effects.service.js';

/** Database'ning ustunlari va qatorlari. Sahifa sifatidagi hamma narsa (ruxsat, trash) PageService'da. */
@Injectable()
export class TableService {
  constructor(
    @Inject(TableRepository) private readonly tables: TableRepository,
    @Inject(ReminderRepository) private readonly reminders: ReminderRepository,
    @Inject(CellEffectsService) private readonly effects: CellEffectsService,
    @Inject(PageService) private readonly pages: PageService,
    @Inject(MemberService) private readonly members: MemberService,
    @Inject(FileService) private readonly files: FileService,
    @Inject(Changes) private readonly changes: Changes,
    @Inject(UnitOfWork) private readonly uow: UnitOfWork,
  ) {}

  async get(id: string, userId: string | null): Promise<DatabaseDto> {
    const page = await this.pages.get(id, userId);
    assertDatabase(page);
    const [table, stored, rows] = await Promise.all([
      this.tables.find(id),
      this.tables.values(id),
      this.pages.visibleChildren(id, userId),
    ]);
    const values: Record<string, RowValues> = {};
    for (const row of rows) if (stored[row.id]) values[row.id] = stored[row.id]!;
    const { properties } = table.snapshot;
    const [people, files] = await Promise.all([
      this.peopleIn(page.workspaceId, table, rows, values),
      this.files.describe(
        rows.map((row) => row.id),
        fileIdsIn(properties, Object.entries(values)),
      ),
    ]);
    return { ...table.snapshot, values, people, files };
  }

  /** Faqat shu jadvalda ko'rinadigan odamlar: a'zolar ro'yxati va emaillar ko'ruvchiga chiqmaydi. */
  private async peopleIn(
    workspaceId: string,
    table: Table,
    rows: PageDto[],
    values: Record<string, RowValues>,
  ) {
    const { properties } = table.snapshot;
    const has = (type: PropertyType) => properties.some((p) => p.type === type);
    // Filtrga istalgan id yozish mumkin: begona odamning ismi chiqmasin
    const filtered = new Set(filteredPeople(table.snapshot));
    const participants = filtered.size > 0 ? await this.members.participants(workspaceId) : [];
    const ids = [
      ...Object.values(values).flatMap((row) => assignedPeople(properties, row)),
      ...participants.map((person) => person.id).filter((personId) => filtered.has(personId)),
      ...(has('created_by') ? rows.map((row) => row.createdBy) : []),
      ...(has('last_edited_by') ? rows.map((row) => row.updatedBy) : []),
    ].filter((personId) => personId !== null);
    const people = await this.members.people(ids);
    return Object.fromEntries(people.map(({ id, name }) => [id, name]));
  }

  addProperty(id: string, input: AddPropertyInput, userId: string) {
    return this.change(id, userId, (table) => table.addProperty(input));
  }

  updateProperty(
    id: string,
    propertyId: string,
    { name, type, ...settings }: UpdatePropertyInput,
    userId: string,
  ) {
    return this.change(id, userId, async (table) => {
      if (name) table.renameProperty(propertyId, name);
      await this.keepingStatuses(id, table, propertyId, () =>
        table.setSettings(propertyId, settings),
      );
      if (type) await this.changeType(id, table, propertyId, type);
    });
  }

  moveProperty(id: string, propertyId: string, { afterId }: MovePropertyInput, userId: string) {
    return this.change(id, userId, (table) => table.moveProperty(propertyId, afterId));
  }

  removeProperty(id: string, propertyId: string, userId: string) {
    return this.change(id, userId, async (table) => {
      table.removeProperty(propertyId);
      await this.reminders.removeColumn(id, propertyId);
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
    return this.change(id, userId, (table) =>
      this.keepingStatuses(id, table, propertyId, () =>
        table.updateOption(propertyId, optionId, changes),
      ),
    );
  }

  moveOption(
    id: string,
    propertyId: string,
    optionId: string,
    to: MoveOptionInput,
    userId: string,
  ) {
    return this.change(id, userId, (table) =>
      this.keepingStatuses(id, table, propertyId, () => table.moveOption(propertyId, optionId, to)),
    );
  }

  removeOption(id: string, propertyId: string, optionId: string, userId: string) {
    return this.change(id, userId, (table) => table.removeOption(propertyId, optionId));
  }

  addView(id: string, input: AddViewInput, userId: string) {
    return this.change(id, userId, (table) => table.addView(input));
  }

  configureView(id: string, viewId: string, changes: UpdateViewInput, userId: string) {
    return this.change(id, userId, (table) => table.configureView(viewId, changes));
  }

  moveView(id: string, viewId: string, { afterId }: MoveViewInput, userId: string) {
    return this.change(id, userId, (table) => table.moveView(viewId, afterId));
  }

  removeView(id: string, viewId: string, userId: string) {
    return this.change(id, userId, (table) => table.removeView(viewId));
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
      const write = await this.readCells(databaseId, row.id, values, userId);
      await this.writeCells(await this.effects.withoutStrangers(write));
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
      const write = await this.readCells(row.parentId, rowId, { [propertyId]: value }, userId);
      await this.effects.assertAssignable(write);
      await this.writeCells(write);
      this.publish(row.workspaceId, row.parentId);
      return row;
    });
  }

  /** Bitta qiymat bir nechta qatorga: hammasi yoki hech biri. */
  async setValues(
    databaseId: string,
    { rowIds, propertyId, value }: SetValuesInput,
    userId: string,
  ): Promise<void> {
    await this.uow.run(async () => {
      // Ikki odam bir xil qatorlarni birdan o'zgartirsa, bir-birini kutib qolmasin
      for (const rowId of rowIds.toSorted()) {
        // Kimdir o'chirib ulgurgan qator qolganlarini to'xtatmaydi
        if ((await this.pages.get(rowId, userId)).trashedAt) continue;
        const { parentId } = await this.setValue(rowId, { propertyId, value }, userId);
        if (parentId !== databaseId) throw new NotFoundError('Page not found');
      }
    });
  }

  /** Nusxalangan sahifalarning ustunlari, ko'rinishlari va qiymatlari. Xaritalar: eski id → yangi id. */
  async copy(
    pages: Map<string, string>,
    files: Map<string, string>,
    userId: string,
  ): Promise<void> {
    const ids = [...pages.keys()];
    for (const [id, table] of await this.tables.findMany(ids)) {
      const copyId = pages.get(id)!;
      await this.tables.lock(copyId, 'write');
      await this.tables.save(copyId, table.copyFor(id, copyId));
    }
    const newId = (id: string) => files.get(id) ?? id;
    const copied = [...(await this.tables.valuesOf(ids))].map(([id, values]) => ({
      rowId: pages.get(id)!,
      values: Object.fromEntries(
        Object.entries(values).map(([propertyId, value]) => [
          propertyId,
          Array.isArray(value) ? value.map(newId) : value,
        ]),
      ),
    }));
    await this.tables.addRows(copied);
    await this.tables.copyReminders(pages, userId);
  }

  private publish(workspaceId: string, databaseId: string): void {
    this.changes.publish({ workspaceId, change: { kind: 'database', databaseId } });
  }

  /** Kelgan qiymatlarni ustun turiga solishtiradi; ustunlar tranzaksiya oxirigacha o'zgarmaydi. */
  private async readCells(
    databaseId: string,
    rowId: string,
    input: Record<string, unknown>,
    userId: string,
  ): Promise<CellWrite> {
    const table = await this.tables.lock(databaseId, 'read');
    const values: WrittenValues = {};
    for (const [propertyId, value] of Object.entries(input)) {
      values[propertyId] = valueSchema(table.property(propertyId)).parse(value);
    }
    await this.assertOwnFiles(table, rowId, values);
    const before = await this.tables.row(rowId);
    return { rowId, properties: table.snapshot.properties, before, values, userId };
  }

  private async writeCells(write: CellWrite): Promise<void> {
    if (Object.keys(write.values).length === 0) return;
    await this.tables.setValues(write.rowId, write.values);
    await this.effects.apply(write);
  }

  /** Tegilmagan katak sukutdagi holatni ko'rsatadi: sukut almashsa, u o'zining avvalgi holatida qoladi. */
  private async keepingStatuses(
    id: string,
    table: Table,
    propertyId: string,
    apply: () => void,
  ): Promise<void> {
    const before = table.property(propertyId);
    apply();
    const after = table.property(propertyId);
    const previous = defaultStatus(before);
    if (after.type !== 'status' || !previous || defaultStatus(after) === previous) return;
    const cells = await this.tables.column(id, propertyId);
    await this.tables.setColumn(
      propertyId,
      cells.map(({ rowId, value }) => ({ rowId, value: readValue(before, value) })),
    );
  }

  /** Fayl qatorning o'z sahifasiga yuklangan bo'lishi shart: huquqi ham, umri ham shundan keladi. */
  private async assertOwnFiles(table: Table, rowId: string, values: WrittenValues): Promise<void> {
    const ids = Object.entries(values).flatMap(([id, value]) =>
      table.property(id).type === 'files' && Array.isArray(value) ? value : [],
    );
    const known = await this.files.describe([rowId], ids);
    if (ids.some((id) => !known[id])) throw new NotFoundError('File not found');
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
    await this.reminders.removeColumn(id, propertyId);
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

function fileIdsIn(properties: Property[], rows: [rowId: string, values: RowValues][]): string[] {
  const columns = properties.filter(({ type }) => type === 'files');
  return rows.flatMap(([, values]) =>
    columns.flatMap((column) => {
      const value = readValue(column, values[column.id]);
      return Array.isArray(value) ? value.filter(isFileId) : [];
    }),
  );
}

function assertDatabase({ kind }: Pick<PageDto, 'kind'>): void {
  if (kind !== 'database') throw new NotFoundError('Database not found');
}
