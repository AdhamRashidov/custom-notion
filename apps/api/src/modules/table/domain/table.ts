import { randomUUID } from 'node:crypto';
import {
  type AddPropertyInput,
  type AddViewInput,
  type DatabaseViewDto,
  defaultView,
  DEFAULT_STATUSES,
  hasOptions,
  isDateType,
  isGroupable,
  mergeView,
  type MoveOptionInput,
  moveOption,
  type Property,
  type PropertySettings,
  type PropertyOption,
  type PropertyType,
  TITLE_ID,
  type UpdateOptionInput,
  type UpdateViewInput,
  type ViewLayout,
  type ViewSettings,
  withoutOption,
} from '@nova/shared';
import { NotFoundError, RuleViolationError } from '../../../shared/domain/domain-error.js';

export type TableState = { properties: Property[]; views: DatabaseViewDto[] };

/** Ko'rinish uchun yaratilgan ustun kartada takrorlanmaydi. */
const hiding = (view: DatabaseViewDto, id: string, isNew: boolean): DatabaseViewDto =>
  isNew ? { ...view, hidden: [...view.hidden, id] } : view;

const MAX_PROPERTIES = 100;
const MAX_OPTIONS = 200;
const MAX_VIEWS = 50;
/** Sarlavha ustunining nomi: u sahifaning o'zida, `properties` ga kirmaydi. */
const TITLE_NAME = 'Name';

const TYPE_NAMES: Record<PropertyType, string> = {
  text: 'Text',
  number: 'Number',
  select: 'Select',
  multi_select: 'Multi-select',
  status: 'Status',
  date: 'Date',
  person: 'Person',
  files: 'Files & media',
  checkbox: 'Checkbox',
  url: 'URL',
  email: 'Email',
  phone: 'Phone',
  created_time: 'Created time',
  last_edited_time: 'Last edited time',
  created_by: 'Created by',
  last_edited_by: 'Last edited by',
};

const NO_GROUPS = { groupOrder: [], hiddenGroups: [], collapsedGroups: [] };
/** Board ochilganda ustunlar shu turlardan birinchi topilganiga bo'linadi. */
const BOARD_TYPES: PropertyType[] = ['status', 'select', 'multi_select', 'person', 'checkbox'];

/** Database'ning ustunlari va ko'rinishlari. Ko'rinish doim faqat mavjud ustunlarga ishora qiladi. */
export class Table {
  private constructor(
    private properties: Property[],
    private views: DatabaseViewDto[],
  ) {}

  /** Birinchi ko'rinishning id'si database'niki: hali saqlanmagan bo'lsa ham o'zgarmaydi. */
  static empty(databaseId: string): Table {
    return new Table([], [{ ...defaultView('table'), id: databaseId }]);
  }

  /** Keyin qo'shilgan sozlamalar eski ko'rinishda bo'lmaydi: ular sukut qiymatini oladi. */
  static restoreFrom({ properties, views }: TableState): Table {
    return new Table(
      properties,
      views.map((view) => ({ ...defaultView(view.layout), ...view })),
    );
  }

  get snapshot(): TableState {
    return { properties: this.properties, views: this.views };
  }

  /** Ustun id'lari saqlanadi: qator asl jadval va nusxasi orasida ko'chsa qiymatlari yo'qolmaydi. */
  copyFor(databaseId: string, copyId: string): Table {
    const views = this.views.map((v) => (v.id === databaseId ? { ...v, id: copyId } : v));
    return new Table(this.properties, views);
  }

  property(id: string): Property {
    const property = this.properties.find((p) => p.id === id);
    if (!property) throw new NotFoundError('Property not found');
    return property;
  }

  addProperty(input: AddPropertyInput): void {
    if (this.properties.length >= MAX_PROPERTIES) {
      throw new RuleViolationError(`A database can have at most ${MAX_PROPERTIES} properties`);
    }
    this.appendProperty(input);
  }

  private appendProperty({ type, name, afterId }: AddPropertyInput): void {
    if (name) this.assertNameFree(name);
    const options =
      type === 'status' ? DEFAULT_STATUSES.map((s) => ({ ...s, id: randomUUID() })) : [];
    const property = { id: randomUUID(), name: name ?? this.freeName(type), type, options };
    this.insert(property, afterId === undefined ? (this.properties.at(-1)?.id ?? null) : afterId);
    // Kartada faqat tanlangan ustunlar turadi, jadvalda esa hammasi
    this.mapViews((view) =>
      view.layout === 'table' ? view : { ...view, hidden: [...view.hidden, property.id] },
    );
  }

  renameProperty(id: string, name: string): void {
    this.assertNameFree(name, id);
    this.replace({ ...this.property(id), name });
  }

  /** Sana formati va shu kabilar. */
  setSettings(id: string, settings: PropertySettings): void {
    this.replace({ ...this.property(id), ...settings });
  }

  /** Nomi sukut bo'yicha qo'yilgan bo'lsa, u ham yangi turga moslashadi. */
  changeType(id: string, type: PropertyType, options: PropertyOption[]): void {
    const { name, type: previous } = this.property(id);
    const isDefaultName = new RegExp(`^${TYPE_NAMES[previous]}( \\d+)?$`).test(name);
    this.replace({ id, name: isDefaultName ? this.freeName(type, id) : name, type, options });
    // Filtr shartlari turga bog'liq, saralash esa har qanday turda ishlaydi
    this.mapViews((view) => {
      const changed = {
        ...view,
        filters: view.filters.filter((f) => f.propertyId !== id),
        calculations: { ...view.calculations, [id]: null },
      };
      const isGrouped = view.groupBy === id;
      return isGrouped ? { ...changed, ...NO_GROUPS, groupBy: id } : changed;
    });
  }

  moveProperty(id: string, afterId: string | null): void {
    if (id === afterId) return;
    const property = this.property(id);
    this.properties = this.properties.filter((p) => p.id !== id);
    this.insert(property, afterId);
  }

  removeProperty(id: string): void {
    this.property(id);
    this.properties = this.properties.filter((p) => p.id !== id);
    this.mapViews((view) => view);
  }

  /** Bir xil id qayta kelsa (javobi yo'qolgan so'rov) hech narsa o'zgarmaydi. */
  addOption(propertyId: string, option: PropertyOption): void {
    const property = this.propertyWithOptions(propertyId);
    if (property.options.some((o) => o.id === option.id)) return;
    if (property.options.length >= MAX_OPTIONS) {
      throw new RuleViolationError(`A property can have at most ${MAX_OPTIONS} options`);
    }
    this.setOptions(property, [...property.options, option]);
  }

  updateOption(propertyId: string, optionId: string, changes: UpdateOptionInput): void {
    const property = this.propertyWithOption(propertyId, optionId);
    this.setOptions(
      property,
      property.options.map((o) => (o.id === optionId ? { ...o, ...changes } : o)),
    );
  }

  moveOption(propertyId: string, optionId: string, to: MoveOptionInput): void {
    const property = this.propertyWithOption(propertyId, optionId);
    if (to.afterId) this.propertyWithOption(propertyId, to.afterId);
    this.setOptions(property, moveOption(property.options, optionId, to));
  }

  removeOption(propertyId: string, optionId: string): void {
    const property = this.propertyWithOption(propertyId, optionId);
    if (property.type === 'status' && property.options.length === 1) {
      throw new RuleViolationError('A status needs at least one option');
    }
    this.setOptions(
      property,
      property.options.filter((o) => o.id !== optionId),
    );
    this.mapViews((view) => withoutOption(view, optionId));
  }

  /** Bir xil id qayta kelsa hech narsa o'zgarmaydi. */
  addView({ id, layout, name, copyOf }: AddViewInput): void {
    if (this.views.some((view) => view.id === id)) return;
    if (this.views.length >= MAX_VIEWS) {
      throw new RuleViolationError(`A database can have at most ${MAX_VIEWS} views`);
    }
    const source = copyOf ? this.view(copyOf) : this.newView(layout);
    const added = { ...source, id, ...(name && { name }) };
    const settled = this.settled(added); // ustun yaratib, boshqa ko'rinishlarni ham o'zgartirishi mumkin
    const index = copyOf ? this.views.findIndex((view) => view.id === copyOf) + 1 : undefined;
    this.views = this.views.toSpliced(index ?? this.views.length, 0, settled);
  }

  configureView(id: string, changes: UpdateViewInput): void {
    const view = this.view(id);
    const next = mergeView(view, changes);
    // Boshqa ustun bo'yicha guruhlansa, eski guruhlarning tartibi va yashirilgani ma'nosiz
    const isRegrouped = changes.groupBy !== undefined && changes.groupBy !== view.groupBy;
    const isRenamedWithLayout = changes.layout && view.name === defaultView(view.layout).name;
    this.replaceView({
      ...next,
      ...(isRegrouped && NO_GROUPS),
      // Calendar o'rtada, Table yonda ochadi: har ko'rinishning o'z odati bor
      ...(changes.layout && !changes.openIn && { openIn: defaultView(changes.layout).openIn }),
      ...(isRenamedWithLayout && !changes.name && { name: defaultView(changes.layout!).name }),
    });
  }

  moveView(id: string, afterId: string | null): void {
    if (id === afterId) return;
    const moved = this.view(id);
    const others = this.views.filter((view) => view.id !== id);
    const index = afterId === null ? 0 : others.indexOf(this.view(afterId)) + 1;
    this.views = others.toSpliced(index, 0, moved);
  }

  removeView(id: string): void {
    this.view(id);
    if (this.views.length === 1) throw new RuleViolationError('A database needs at least one view');
    this.views = this.views.filter((view) => view.id !== id);
  }

  private view(id: string): DatabaseViewDto {
    const view = this.views.find((v) => v.id === id);
    if (!view) throw new NotFoundError('View not found');
    return view;
  }

  private newView(layout: ViewLayout): ViewSettings {
    const hidden = layout === 'table' ? [] : this.properties.map((p) => p.id);
    return { ...defaultView(layout), hidden };
  }

  /** Board guruhsiz, Calendar va Timeline esa sanasiz chizilmaydi: mos ustun bo'lmasa yaratiladi. */
  private settled(view: DatabaseViewDto): DatabaseViewDto {
    const { layout } = view;
    const known = this.withKnownProperties(view);
    if (layout === 'board' && !known.groupBy) {
      const property = BOARD_TYPES.map((type) => this.properties.find((p) => p.type === type)).find(
        (found) => found !== undefined,
      );
      const groupBy = property?.id ?? this.create('status');
      return { ...hiding(known, groupBy, !property), ...NO_GROUPS, groupBy };
    }
    if ((layout === 'calendar' || layout === 'timeline') && !known.dateBy) {
      const property = this.properties.find((p) => p.type === 'date');
      const dateBy = property?.id ?? this.create('date');
      return { ...hiding(known, dateBy, !property), dateBy };
    }
    return known;
  }

  /** Ko'rinish busiz chizilmaydi, shuning uchun ustunlar chegarasiga qaralmaydi. */
  private create(type: PropertyType): string {
    this.appendProperty({ type });
    return this.properties.at(-1)!.id;
  }

  private replaceView(view: DatabaseViewDto): void {
    const settled = this.settled(view);
    this.views = this.views.map((other) => (other.id === view.id ? settled : other));
  }

  private mapViews(change: (view: DatabaseViewDto) => DatabaseViewDto): void {
    this.views = this.views.map(change);
    for (const { id } of this.views) this.replaceView(this.view(id));
  }

  private propertyWithOptions(id: string): Property {
    const property = this.property(id);
    if (!hasOptions(property.type)) {
      throw new RuleViolationError('This property does not have options');
    }
    return property;
  }

  private propertyWithOption(id: string, optionId: string): Property {
    const property = this.propertyWithOptions(id);
    if (!property.options.some((o) => o.id === optionId)) {
      throw new NotFoundError('Option not found');
    }
    return property;
  }

  /** Nomlar takrorlanmaydi; guruh faqat Status'da bo'ladi. */
  private setOptions(property: Property, options: PropertyOption[]): void {
    const names = new Set(options.map((o) => o.name.toLowerCase()));
    if (names.size < options.length) {
      throw new RuleViolationError('An option with this name already exists');
    }
    const normalized = options.map(({ group, ...option }) =>
      property.type === 'status' ? { ...option, group: group ?? ('todo' as const) } : option,
    );
    this.replace({ ...property, options: normalized });
  }

  private insert(property: Property, afterId: string | null): void {
    const index = afterId === null ? 0 : this.properties.indexOf(this.property(afterId)) + 1;
    this.properties = this.properties.toSpliced(index, 0, property);
  }

  private replace(property: Property): void {
    this.properties = this.properties.map((p) => (p.id === property.id ? property : p));
  }

  private isNameFree(name: string, exceptId?: string): boolean {
    const taken = this.properties.filter((p) => p.id !== exceptId).map((p) => p.name);
    return ![TITLE_NAME, ...taken].some((other) => other.toLowerCase() === name.toLowerCase());
  }

  private assertNameFree(name: string, exceptId?: string): void {
    if (!this.isNameFree(name, exceptId)) {
      throw new RuleViolationError('A property with this name already exists');
    }
  }

  private freeName(type: PropertyType, exceptId?: string): string {
    const base = TYPE_NAMES[type];
    for (let n = 0; ; n++) {
      const name = n ? `${base} ${n}` : base;
      if (this.isNameFree(name, exceptId)) return name;
    }
  }

  private withKnownProperties(view: DatabaseViewDto): DatabaseViewDto {
    const known = (id: string) => id === TITLE_ID || this.properties.some((p) => p.id === id);
    const pick = <V>(record: Record<string, V>) =>
      Object.fromEntries(
        Object.entries(record).filter(([id, value]) => known(id) && value !== null),
      );
    const typeOf = (id: string | null) => this.properties.find((p) => p.id === id)?.type;
    const [group, date] = [typeOf(view.groupBy), typeOf(view.dateBy)];
    return {
      ...view,
      hidden: view.hidden.filter(known),
      wrapped: view.wrapped.filter(known),
      widths: pick(view.widths),
      calculations: pick(view.calculations),
      filters: view.filters.filter((f) => known(f.propertyId)),
      sorts: view.sorts.filter((s) => known(s.propertyId)),
      groupBy: group && isGroupable(group) ? view.groupBy : null,
      dateBy: date && isDateType(date) ? view.dateBy : null,
    };
  }
}
