import { randomUUID } from 'node:crypto';
import {
  type AddPropertyInput,
  DEFAULT_STATUSES,
  hasOptions,
  mergeView,
  type Property,
  type PropertyOption,
  type PropertyType,
  type TableView,
  TITLE_ID,
  type UpdateOptionInput,
  type UpdateViewInput,
  withoutOption,
} from '@nova/shared';
import { NotFoundError, RuleViolationError } from '../../../shared/domain/domain-error.js';

export type TableState = { properties: Property[]; view: TableView };

const MAX_PROPERTIES = 100;
const MAX_OPTIONS = 200;
/** Sarlavha ustunining nomi: u sahifaning o'zida, `properties` ga kirmaydi. */
const TITLE_NAME = 'Name';

const TYPE_NAMES: Record<PropertyType, string> = {
  text: 'Text',
  number: 'Number',
  select: 'Select',
  multi_select: 'Multi-select',
  status: 'Status',
  date: 'Date',
  checkbox: 'Checkbox',
  url: 'URL',
  email: 'Email',
  phone: 'Phone',
  created_time: 'Created time',
  last_edited_time: 'Last edited time',
};

const EMPTY_VIEW: TableView = {
  name: 'Table',
  hidden: [],
  wrapped: [],
  widths: {},
  filters: [],
  sorts: [],
};

/** Database'ning ustunlari va ko'rinishi. Ko'rinish doim faqat mavjud ustunlarga ishora qiladi. */
export class Table {
  private constructor(
    private properties: Property[],
    private view: TableView,
  ) {}

  static empty(): Table {
    return new Table([], EMPTY_VIEW);
  }

  static restoreFrom({ properties, view }: TableState): Table {
    return new Table(properties, view);
  }

  get snapshot(): TableState {
    return { properties: this.properties, view: this.view };
  }

  property(id: string): Property {
    const property = this.properties.find((p) => p.id === id);
    if (!property) throw new NotFoundError('Property not found');
    return property;
  }

  addProperty({ type, name, afterId }: AddPropertyInput): void {
    if (this.properties.length >= MAX_PROPERTIES) {
      throw new RuleViolationError(`A database can have at most ${MAX_PROPERTIES} properties`);
    }
    if (name) this.assertNameFree(name);
    const options =
      type === 'status' ? DEFAULT_STATUSES.map((s) => ({ ...s, id: randomUUID() })) : [];
    const property = { id: randomUUID(), name: name ?? this.freeName(type), type, options };
    this.insert(property, afterId === undefined ? (this.properties.at(-1)?.id ?? null) : afterId);
  }

  renameProperty(id: string, name: string): void {
    this.assertNameFree(name, id);
    this.replace({ ...this.property(id), name });
  }

  /** Nomi sukut bo'yicha qo'yilgan bo'lsa, u ham yangi turga moslashadi. */
  changeType(id: string, type: PropertyType, options: PropertyOption[]): void {
    const { name, type: previous } = this.property(id);
    const isDefaultName = new RegExp(`^${TYPE_NAMES[previous]}( \\d+)?$`).test(name);
    this.replace({ id, name: isDefaultName ? this.freeName(type, id) : name, type, options });
    // Filtr shartlari turga bog'liq, saralash esa har qanday turda ishlaydi
    this.view = { ...this.view, filters: this.view.filters.filter((f) => f.propertyId !== id) };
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
    this.view = this.withKnownProperties(this.view);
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

  removeOption(propertyId: string, optionId: string): void {
    const property = this.propertyWithOption(propertyId, optionId);
    if (property.type === 'status' && property.options.length === 1) {
      throw new RuleViolationError('A status needs at least one option');
    }
    this.setOptions(
      property,
      property.options.filter((o) => o.id !== optionId),
    );
    this.view = withoutOption(this.view, optionId);
  }

  configureView(changes: UpdateViewInput): void {
    this.view = this.withKnownProperties(mergeView(this.view, changes));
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

  private withKnownProperties(view: TableView): TableView {
    const known = (id: string) => id === TITLE_ID || this.properties.some((p) => p.id === id);
    return {
      name: view.name,
      hidden: view.hidden.filter(known),
      wrapped: view.wrapped.filter(known),
      widths: Object.fromEntries(Object.entries(view.widths).filter(([id]) => known(id))),
      filters: view.filters.filter((f) => known(f.propertyId)),
      sorts: view.sorts.filter((s) => known(s.propertyId)),
    };
  }
}
