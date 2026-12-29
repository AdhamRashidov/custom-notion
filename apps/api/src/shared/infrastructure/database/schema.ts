import {
  ACCESS_LEVELS,
  type DateValue,
  MEMBER_ROLES,
  NOTIFICATION_KINDS,
  PAGE_KINDS,
  type Property,
  type RowValues,
  type DatabaseViewDto,
  USE_CASES,
  WORKSPACE_ACCESS,
} from '@nova/shared';
import { isNotNull, isNull, sql } from 'drizzle-orm';
import {
  type AnyPgColumn,
  boolean,
  customType,
  index,
  integer,
  json,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';

/** BlockNote bloki: ichini faqat o'giruvchi biladi. */
export type LegacyBlock = { id: string; type: string; [key: string]: unknown };

/** Fractional index kalitlari bayt tartibida solishtirilishi shart, shuning uchun COLLATE "C". */
const orderKey = customType<{ data: string }>({ dataType: () => 'text collate "C"' });

const bytes = customType<{ data: Uint8Array; driverData: Buffer }>({
  dataType: () => 'bytea',
  toDriver: (value) => Buffer.from(value),
});

export const users = pgTable(
  'users',
  {
    id: uuid().primaryKey(),
    name: text().notNull(),
    email: text().notNull(),
    /** null = parol o'rnatilmagan: faqat email kodi yoki Google orqali kiradi. */
    passwordHash: text('password_hash'),
    useCase: text('use_case', { enum: USE_CASES }),
    onboardedAt: timestamp('onboarded_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex('users_email_uq').on(sql`lower(${t.email})`)],
);

export const sessions = pgTable(
  'sessions',
  {
    /** Token emas, uning SHA-256 xeshi: baza sizib chiqsa ham sessiyani o'g'irlab bo'lmaydi. */
    tokenHash: text('token_hash').primaryKey(),
    /** Ro'yxatda ko'rsatiladigan ochiq identifikator (token xeshi tashqariga chiqmaydi). */
    id: uuid().notNull().unique().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    method: text({ enum: ['code', 'password', 'google'] }).notNull(),
    userAgent: text('user_agent'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    lastActiveAt: timestamp('last_active_at', { withTimezone: true }).notNull().defaultNow(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  },
  (t) => [index('sessions_user_idx').on(t.userId), index('sessions_expires_idx').on(t.expiresAt)],
);

/**
 * Kod uni so'ragan brauzerga bog'langan (`flow` cookie'sining xeshi): begona odam emailni bilgani bilan
 * egasining kodini almashtira yoki urinishlarini tugata olmaydi.
 */
export const authCodes = pgTable(
  'auth_codes',
  {
    flowHash: text('flow_hash').primaryKey(),
    email: text().notNull(),
    codeHash: text('code_hash').notNull(),
    attempts: integer().notNull().default(0),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  },
  (t) => [index('auth_codes_expires_idx').on(t.expiresAt)],
);

export const oauthAccounts = pgTable(
  'oauth_accounts',
  {
    provider: text({ enum: ['google'] }).notNull(),
    subject: text().notNull(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
  },
  (t) => [
    primaryKey({ columns: [t.provider, t.subject] }),
    index('oauth_accounts_user_idx').on(t.userId),
  ],
);

export const rateLimits = pgTable(
  'rate_limits',
  {
    key: text().primaryKey(),
    count: integer().notNull(),
    resetsAt: timestamp('resets_at', { withTimezone: true }).notNull(),
  },
  (t) => [index('rate_limits_resets_idx').on(t.resetsAt)],
);

export const workspaces = pgTable('workspaces', {
  id: uuid().primaryKey(),
  name: text().notNull(),
  /** Havola orqali qo'shilish o'chiq bo'lsa null. */
  inviteToken: text('invite_token').unique(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

/** Hali hisobi yo'q odamlarga takliflar; shu email bilan kirilganda a'zolikka aylanadi. */
export const workspaceInvites = pgTable(
  'workspace_invites',
  {
    id: uuid().primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    /** Doim kichik harfda. */
    email: text().notNull(),
    role: text({ enum: MEMBER_ROLES }).notNull(),
    invitedBy: uuid('invited_by').references(() => users.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('workspace_invites_email_uq').on(t.workspaceId, t.email),
    index('workspace_invites_email_idx').on(t.email),
  ],
);

export const workspaceMembers = pgTable(
  'workspace_members',
  {
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    role: text({ enum: MEMBER_ROLES }).notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.workspaceId, t.userId] }),
    index('workspace_members_user_idx').on(t.userId),
  ],
);

export const pages = pgTable(
  'pages',
  {
    id: uuid().primaryKey(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    parentId: uuid('parent_id').references((): AnyPgColumn => pages.id, { onDelete: 'cascade' }),
    kind: text({ enum: PAGE_KINDS }).notNull().default('page'),
    title: text().notNull(),
    icon: text(),
    cover: text(),
    coverPosition: integer('cover_position').notNull().default(50),
    position: orderKey().notNull(),
    /** Workspace a'zolarining huquqi; null = otasidagidek, ildizda esa to'liq. */
    workspaceAccess: text('workspace_access', { enum: WORKSPACE_ACCESS }),
    /** Havolasi bor har kim o'qiy oladi. */
    webAccess: boolean('web_access').notNull().default(false),
    createdBy: uuid('created_by').references(() => users.id, { onDelete: 'set null' }),
    updatedBy: uuid('updated_by').references(() => users.id, { onDelete: 'set null' }),
    trashedAt: timestamp('trashed_at', { withTimezone: true }),
    /** Qaysi sahifa o'chirilganda bu ham trash'ga tushgan (o'zi bo'lsa: ildiz). */
    trashedRootId: uuid('trashed_root_id'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('pages_siblings_idx').on(t.workspaceId, t.parentId, t.position),
    index('pages_parent_idx').on(t.parentId),
    index('pages_trashed_root_idx').on(t.trashedRootId).where(isNotNull(t.trashedRootId)),
  ],
);

/** Alohida odamlarga berilgan huquq. Email bo'yicha: hali ro'yxatdan o'tmagan odamga ham beriladi. */
export const pageGrants = pgTable(
  'page_grants',
  {
    pageId: uuid('page_id')
      .notNull()
      .references(() => pages.id, { onDelete: 'cascade' }),
    /** Doim kichik harfda. */
    email: text().notNull(),
    level: text({ enum: ACCESS_LEVELS }).notNull(),
  },
  (t) => [primaryKey({ columns: [t.pageId, t.email] }), index('page_grants_email_idx').on(t.email)],
);

/** Alohida jadval: sahifalar ro'yxati og'ir kontentni birga o'qimaydi. */
export const pageContents = pgTable('page_contents', {
  pageId: uuid('page_id')
    .primaryKey()
    .references(() => pages.id, { onDelete: 'cascade' }),
  /** Yjs hujjati: tahrirlar tarixi bilan, shuning uchun bir vaqtdagi o'zgarishlar qo'shiladi. */
  state: bytes(),
  /** Birga tahrirlashdan oldingi format. `state` yozilgach o'qilmaydi. */
  legacyBlocks: json('blocks').$type<LegacyBlock[]>(),
  version: integer().notNull(),
});

/** Database sahifasining ustunlari va ko'rinishi. Sozlanmagan database'da qator bo'lmaydi. */
export const databases = pgTable('databases', {
  pageId: uuid('page_id')
    .primaryKey()
    .references(() => pages.id, { onDelete: 'cascade' }),
  properties: jsonb().$type<Property[]>().notNull(),
  views: jsonb().$type<DatabaseViewDto[]>().notNull(),
});

/** Jadval qatorining qiymatlari. `jsonb`: har bir katak alohida, boshqalariga tegmasdan yoziladi. */
export const pageProperties = pgTable('page_properties', {
  pageId: uuid('page_id')
    .primaryKey()
    .references(() => pages.id, { onDelete: 'cascade' }),
  values: jsonb().$type<RowValues>().notNull(),
});

/** Yuklangan fayl. Uni ko'rish huquqi sahifasidan keladi. */
export const files = pgTable(
  'files',
  {
    id: uuid().primaryKey(),
    pageId: uuid('page_id')
      .notNull()
      .references(() => pages.id, { onDelete: 'cascade' }),
    name: text().notNull(),
    mime: text().notNull(),
    size: integer().notNull(),
    uploadedBy: uuid('uploaded_by').references(() => users.id, { onDelete: 'set null' }),
    /** null = hali to'liq yuklanmagan */
    completedAt: timestamp('completed_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('files_page_idx').on(t.pageId),
    index('files_unfinished_idx').on(t.createdAt).where(isNull(t.completedAt)),
  ],
);

/** Bo'laklab: katta video xotiraga butunlay o'qilmaydi, o'rtasidan ham o'ynatiladi. */
export const fileChunks = pgTable(
  'file_chunks',
  {
    fileId: uuid('file_id')
      .notNull()
      .references(() => files.id, { onDelete: 'cascade' }),
    index: integer().notNull(),
    data: bytes().notNull(),
  },
  (t) => [primaryKey({ columns: [t.fileId, t.index] })],
);

/** Sana katagidagi eslatma. Katak o'zgarsa qator ham almashadi. */
export const reminders = pgTable(
  'reminders',
  {
    pageId: uuid('page_id')
      .notNull()
      .references(() => pages.id, { onDelete: 'cascade' }),
    propertyId: uuid('property_id').notNull(),
    remindAt: timestamp('remind_at', { withTimezone: true }).notNull(),
    /** Qatorga hech kim biriktirilmagan bo'lsa shu odamga boradi */
    setBy: uuid('set_by').references(() => users.id, { onDelete: 'cascade' }),
    sentAt: timestamp('sent_at', { withTimezone: true }),
  },
  (t) => [
    primaryKey({ columns: [t.pageId, t.propertyId] }),
    index('reminders_due_idx').on(t.remindAt).where(isNull(t.sentAt)),
  ],
);

export const notifications = pgTable(
  'notifications',
  {
    id: uuid().primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    pageId: uuid('page_id')
      .notNull()
      .references(() => pages.id, { onDelete: 'cascade' }),
    kind: text({ enum: NOTIFICATION_KINDS }).notNull(),
    /** Kim qilgani; eslatmada null */
    actorId: uuid('actor_id').references(() => users.id, { onDelete: 'set null' }),
    /** Qaysi ustun va (eslatmada) qaysi sana */
    propertyName: text('property_name').notNull(),
    date: jsonb().$type<DateValue>(),
    readAt: timestamp('read_at', { withTimezone: true }),
    archivedAt: timestamp('archived_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('notifications_user_idx').on(t.userId, t.workspaceId, t.createdAt)],
);
