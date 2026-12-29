import {
  type DatabaseSchemaDto,
  type DateValue,
  idSchema,
  type Property,
  type PropertyValue,
  readValue,
  type RowValues,
} from '@nova/shared';

export type WrittenValues = Record<string, PropertyValue | null>;
export type Assignment = { property: Property; userIds: string[] };
export type ReminderChange = { propertyId: string; remindAt: Date | null };

const peopleIn = (property: Property, value: PropertyValue | null | undefined): string[] =>
  property.type === 'person' ? ((readValue(property, value ?? undefined) ?? []) as string[]) : [];

const written = (properties: Property[], values: WrittenValues) =>
  properties.filter(({ id }) => id in values);

/** Person ustunlariga shu yozuvda qo'shilgan odamlar; avval turganlari kirmaydi. */
export const addedPeople = (
  properties: Property[],
  before: RowValues,
  values: WrittenValues,
): Assignment[] =>
  written(properties, values)
    .map((property) => {
      const earlier = peopleIn(property, before[property.id]);
      const now = peopleIn(property, values[property.id]);
      return { property, userIds: now.filter((id) => !earlier.includes(id)) };
    })
    .filter(({ userIds }) => userIds.length > 0);

/** Qatorga biriktirilgan hamma odamlar. */
export const assignedPeople = (properties: Property[], values: RowValues): string[] => [
  ...new Set(properties.flatMap((property) => peopleIn(property, values[property.id]))),
];

const PEOPLE_TYPES = ['person', 'created_by', 'last_edited_by'];

/** Filtrlarda tanlangan odamlar: ular birorta katakda bo'lmasa ham ismi yozib turiladi. */
export const filteredPeople = ({ properties, views }: DatabaseSchemaDto): string[] =>
  views
    .flatMap(({ filters }) => filters)
    .filter(({ propertyId: id }) =>
      properties.some((p) => p.id === id && PEOPLE_TYPES.includes(p.type)),
    )
    .flatMap(({ value }) => value)
    .filter((id): id is string => idSchema.safeParse(id).success);

export const reminderChanges = (properties: Property[], values: WrittenValues): ReminderChange[] =>
  written(properties, values)
    .filter(({ type }) => type === 'date')
    .map(({ id }) => {
      const at = (values[id] as DateValue | null)?.reminder?.at;
      return { propertyId: id, remindAt: at ? new Date(at) : null };
    });

/** Eslatma hali ham shu katakka tegishlimi: qator boshqa joyga ko'chgan bo'lishi mumkin. */
export function dateToRemind(
  property: Property | undefined,
  values: RowValues,
  remindAt: Date,
): DateValue | null {
  if (property?.type !== 'date') return null;
  const date = readValue(property, values[property.id]) as DateValue | undefined;
  const isSame = date?.reminder && Date.parse(date.reminder.at) === remindAt.getTime();
  return isSame ? date : null;
}
