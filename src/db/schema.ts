import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  date,
  index,
  integer,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

const now = (name: string) => timestamp(name, { withTimezone: true }).notNull().defaultNow();
const when = (name: string) => timestamp(name, { withTimezone: true });

// ---- Contas (tabelas do Better Auth) ----

export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  createdAt: now("created_at"),
  updatedAt: now("updated_at"),
});

export const session = pgTable(
  "session",
  {
    id: text("id").primaryKey(),
    expiresAt: when("expires_at").notNull(),
    token: text("token").notNull().unique(),
    createdAt: now("created_at"),
    updatedAt: now("updated_at"),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
  },
  (t) => [index("session_user_idx").on(t.userId)],
);

export const account = pgTable(
  "account",
  {
    id: text("id").primaryKey(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: when("access_token_expires_at"),
    refreshTokenExpiresAt: when("refresh_token_expires_at"),
    scope: text("scope"),
    password: text("password"),
    createdAt: now("created_at"),
    updatedAt: now("updated_at"),
  },
  (t) => [index("account_user_idx").on(t.userId)],
);

export const verification = pgTable(
  "verification",
  {
    id: text("id").primaryKey(),
    identifier: text("identifier").notNull(),
    value: text("value").notNull(),
    expiresAt: when("expires_at").notNull(),
    createdAt: now("created_at"),
    updatedAt: now("updated_at"),
  },
  (t) => [index("verification_identifier_idx").on(t.identifier)],
);

// ---- Pessoas ----

export const family = pgTable("family", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  createdAt: now("created_at"),
});

/** Cada pessoa participa de no máximo uma família. */
export const familyMember = pgTable(
  "family_member",
  {
    userId: text("user_id")
      .primaryKey()
      .references(() => user.id, { onDelete: "cascade" }),
    familyId: uuid("family_id")
      .notNull()
      .references(() => family.id, { onDelete: "cascade" }),
    joinedAt: now("joined_at"),
  },
  (t) => [index("family_member_family_idx").on(t.familyId)],
);

/** Uma linha por amizade, sempre com userA < userB. */
export const friendship = pgTable(
  "friendship",
  {
    userA: text("user_a")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    userB: text("user_b")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    createdAt: now("created_at"),
  },
  (t) => [
    primaryKey({ columns: [t.userA, t.userB] }),
    index("friendship_b_idx").on(t.userB),
    check("friendship_order", sql`${t.userA} < ${t.userB}`),
  ],
);

/** Link de convite. Com familyId é convite de família; sem, de amizade. */
export const invite = pgTable("invite", {
  code: text("code").primaryKey(),
  fromUserId: text("from_user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  familyId: uuid("family_id").references(() => family.id, { onDelete: "cascade" }),
  expiresAt: when("expires_at").notNull(),
  createdAt: now("created_at"),
});

// ---- Livros ----

export const book = pgTable(
  "book",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    ownerId: text("owner_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    author: text("author").notNull().default(""),
    isbn: text("isbn"),
    coverUrl: text("cover_url"),
    notes: text("notes").notNull().default(""),
    createdAt: now("created_at"),
  },
  (t) => [index("book_owner_idx").on(t.ownerId)],
);

export const loan = pgTable(
  "loan",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    bookId: uuid("book_id")
      .notNull()
      .references(() => book.id, { onDelete: "cascade" }),
    /** Conta de quem pegou, quando a pessoa usa o app. */
    borrowerId: text("borrower_id").references(() => user.id, { onDelete: "set null" }),
    borrowerName: text("borrower_name").notNull(),
    contact: text("contact").notNull().default(""),
    address: text("address").notNull().default(""),
    dueOn: date("due_on", { mode: "string" }),
    lentAt: now("lent_at"),
    returnedAt: when("returned_at"),
  },
  (t) => [
    index("loan_book_idx").on(t.bookId),
    index("loan_borrower_idx").on(t.borrowerId),
    // Um livro físico só pode estar com uma pessoa por vez.
    uniqueIndex("loan_one_open_per_book").on(t.bookId).where(sql`${t.returnedAt} is null`),
  ],
);

/** Leituras de foto por dia, para limitar o gasto com IA. */
export const scanUsage = pgTable(
  "scan_usage",
  {
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    day: date("day", { mode: "string" }).notNull(),
    count: integer("count").notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.userId, t.day] })],
);
