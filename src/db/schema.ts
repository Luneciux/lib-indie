import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  customType,
  date,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

const now = (name: string) => timestamp(name, { withTimezone: true }).notNull().defaultNow();
const when = (name: string) => timestamp(name, { withTimezone: true });

const bytes = customType<{ data: Uint8Array; driverData: Uint8Array }>({ dataType: () => "bytea" });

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
  /** Aparece junto do nome da família. */
  city: text("city").notNull().default(""),
  createdAt: now("created_at"),
});

/** Uma família pode ter várias casas, e uma casa pode fazer parte de várias famílias (family_house). */
export const house = pgTable(
  "house",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** Sem uso desde a migração 0005, que copiou os dois para family_house e resident. */
    familyId: uuid("family_id").references(() => family.id, { onDelete: "set null" }),
    ownerId: text("owner_id")
      .unique()
      .references(() => user.id, { onDelete: "set null" }),
    name: text("name").notNull(),
    address: text("address").notNull().default(""),
    /** Os livros de quem mora aqui são da casa: qualquer morador é dono deles, menos dos escondidos. */
    jointBooks: boolean("joint_books").notNull().default(false),
    createdAt: now("created_at"),
  },
  (t) => [index("house_family_idx").on(t.familyId)],
);

export const familyHouse = pgTable(
  "family_house",
  {
    familyId: uuid("family_id")
      .notNull()
      .references(() => family.id, { onDelete: "cascade" }),
    houseId: uuid("house_id")
      .notNull()
      .references(() => house.id, { onDelete: "cascade" }),
    createdAt: now("created_at"),
  },
  (t) => [primaryKey({ columns: [t.familyId, t.houseId] }), index("family_house_house_idx").on(t.houseId)],
);

/** Onde mora quem tem conta: uma casa por pessoa. */
export const resident = pgTable(
  "resident",
  {
    userId: text("user_id")
      .primaryKey()
      .references(() => user.id, { onDelete: "cascade" }),
    houseId: uuid("house_id")
      .notNull()
      .references(() => house.id, { onDelete: "cascade" }),
    /** Responsável pela casa: decide quem mora nela e quais livros a família vê. Um por casa. */
    isOwner: boolean("is_owner").notNull().default(false),
  },
  (t) => [
    index("resident_house_idx").on(t.houseId),
    uniqueIndex("resident_one_owner_idx").on(t.houseId).where(sql`${t.isOwner}`),
  ],
);

/** Alguém da família quer morar em uma casa, e o responsável por ela ainda não respondeu. */
export const houseRequest = pgTable(
  "house_request",
  {
    userId: text("user_id")
      .primaryKey()
      .references(() => user.id, { onDelete: "cascade" }),
    houseId: uuid("house_id")
      .notNull()
      .references(() => house.id, { onDelete: "cascade" }),
    /** A casa de quem pede é a mesma: as duas viram uma. */
    merge: boolean("merge").notNull().default(false),
    createdAt: now("created_at"),
  },
  (t) => [index("house_request_house_idx").on(t.houseId)],
);

/** Uma pessoa pode participar de várias famílias. Os livros dela aparecem em todas. */
export const familyMember = pgTable(
  "family_member",
  {
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    familyId: uuid("family_id")
      .notNull()
      .references(() => family.id, { onDelete: "cascade" }),
    /** Sem uso desde a migração 0005: a casa de cada pessoa está em resident. */
    houseId: uuid("house_id").references(() => house.id, { onDelete: "set null" }),
    joinedAt: now("joined_at"),
    /** O dono edita, apaga e dá admin. O admin cuida de quem entra, e das casas. */
    role: text("role", { enum: ["dono", "admin", "membro"] })
      .notNull()
      .default("membro"),
    /** Dá para entrar na família sem mostrar os livros, e mostrar depois. */
    sharesBooks: boolean("shares_books").notNull().default(true),
  },
  (t) => [
    primaryKey({ columns: [t.userId, t.familyId] }),
    index("family_member_family_idx").on(t.familyId),
    uniqueIndex("family_one_owner_idx").on(t.familyId).where(sql`${t.role} = 'dono'`),
  ],
);

/** Convite para morar na mesma casa. Quem aceita entra também nas famílias dela. */
export const houseInvite = pgTable(
  "house_invite",
  {
    houseId: uuid("house_id")
      .notNull()
      .references(() => house.id, { onDelete: "cascade" }),
    fromUserId: text("from_user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    toUserId: text("to_user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    /** Pedido para juntar as duas casas, e não só para mudar de casa. */
    merge: boolean("merge").notNull().default(false),
    createdAt: now("created_at"),
  },
  (t) => [primaryKey({ columns: [t.houseId, t.toUserId] }), index("house_invite_to_idx").on(t.toUserId)],
);

/** Alguém sem convite pede a uma pessoa para entrar na família dela. Quem recebe escolhe em qual. */
export const familyRequest = pgTable(
  "family_request",
  {
    fromUserId: text("from_user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    toUserId: text("to_user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    createdAt: now("created_at"),
  },
  (t) => [primaryKey({ columns: [t.fromUserId, t.toUserId] }), index("family_request_to_idx").on(t.toUserId)],
);

/** Pedido de amizade que a outra pessoa ainda não respondeu. */
export const friendRequest = pgTable(
  "friend_request",
  {
    fromUserId: text("from_user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    toUserId: text("to_user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    createdAt: now("created_at"),
  },
  (t) => [primaryKey({ columns: [t.fromUserId, t.toUserId] }), index("friend_request_to_idx").on(t.toUserId)],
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

/** Link de convite: para morar em uma casa (houseId), para uma família (familyId) ou, sem os dois, de amizade. */
export const invite = pgTable("invite", {
  code: text("code").primaryKey(),
  fromUserId: text("from_user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  familyId: uuid("family_id").references(() => family.id, { onDelete: "cascade" }),
  houseId: uuid("house_id").references(() => house.id, { onDelete: "cascade" }),
  expiresAt: when("expires_at").notNull(),
  createdAt: now("created_at"),
});

/** Convite de família para quem já tem conta. Aparece nos avisos da pessoa até ela responder. */
export const familyInvite = pgTable(
  "family_invite",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    familyId: uuid("family_id")
      .notNull()
      .references(() => family.id, { onDelete: "cascade" }),
    fromUserId: text("from_user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    toUserId: text("to_user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    createdAt: now("created_at"),
  },
  (t) => [
    uniqueIndex("family_invite_once").on(t.familyId, t.toUserId),
    index("family_invite_to_idx").on(t.toUserId),
  ],
);

/** Alguém que pega livros mas não tem conta no app. */
export const person = pgTable(
  "person",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    ownerId: text("owner_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    inFamily: boolean("in_family").notNull().default(false),
    /** De qual família a pessoa é. Vazio enquanto quem cadastrou não tem família. */
    familyId: uuid("family_id").references(() => family.id, { onDelete: "set null" }),
    houseId: uuid("house_id").references(() => house.id, { onDelete: "set null" }),
    contact: text("contact").notNull().default(""),
    address: text("address").notNull().default(""),
    /** Endereço da foto (person_photo) ou do personagem. */
    image: text("image"),
    createdAt: now("created_at"),
  },
  (t) => [index("person_owner_idx").on(t.ownerId)],
);

/** Fica fora de person para a lista de pessoas não carregar as fotos. O id é novo a cada foto. */
export const personPhoto = pgTable("person_photo", {
  id: uuid("id").primaryKey().defaultRandom(),
  personId: uuid("person_id")
    .notNull()
    .unique()
    .references(() => person.id, { onDelete: "cascade" }),
  photo: bytes("photo").notNull(),
});

// ---- Perfil ----

/** O que a pessoa conta dela. O nome e o endereço da foto ficam em user, onde todas as telas já leem. */
export const profile = pgTable("profile", {
  userId: text("user_id")
    .primaryKey()
    .references(() => user.id, { onDelete: "cascade" }),
  about: text("about").notNull().default(""),
  /** O id é sorteado a cada foto: quem não vê a pessoa não descobre o endereço. */
  photoId: uuid("photo_id").unique(),
  photo: bytes("photo"),
  /** A foto que veio da conta Google, para poder voltar a ela. */
  accountImage: text("account_image"),
  /** Usa só como catálogo, sem casa nem família. Entrar em uma casa ou família desliga (setup.ts). */
  solo: boolean("solo").notNull().default(false),
  updatedAt: now("updated_at"),
});

/** O que a pessoa contou sobre o seu jeito de ler. Sem linha, ela ainda não passou pelas perguntas; pular grava vazio. */
export const readerProfile = pgTable("reader_profile", {
  userId: text("user_id")
    .primaryKey()
    .references(() => user.id, { onDelete: "cascade" }),
  genres: text("genres")
    .array()
    .notNull()
    .default(sql`'{}'::text[]`),
  themes: text("themes")
    .array()
    .notNull()
    .default(sql`'{}'::text[]`),
  authors: text("authors")
    .array()
    .notNull()
    .default(sql`'{}'::text[]`),
  pace: text("pace").notNull().default(""),
  size: text("size").notNull().default(""),
  habit: text("habit").notNull().default(""),
  /** Livros da seleção que ela ama, pelo id (loved-books.ts). Null: ainda não passou por essa etapa. */
  loved: text("loved").array(),
  /** O que ela escolheu nos duelos de capas, como "vencedor>perdedor" (reader-traits.ts). Null: ainda não jogou. */
  picks: text("picks").array(),
  /** Marcou cristianismo: abre a leitura bíblica. Null: não respondeu. */
  christian: boolean("christian"),
  updatedAt: now("updated_at"),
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
    /** Capa em que o app já procurou o ISBN. Vazio com ISBN preenchido: a pessoa informou, e o app não mexe. */
    isbnCover: text("isbn_cover"),
    coverUrl: text("cover_url"),
    notes: text("notes").notNull().default(""),
    /** Quando a capa foi escolhida ou procurada, para não repetir a busca à toa. */
    coverCheckedAt: when("cover_checked_at"),
    genre: text("genre").notNull().default(""),
    themes: text("themes")
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
    genreCheckedAt: when("genre_checked_at"),
    /** O responsável pela casa escondeu da família: só quem mora com o dono do livro vê. */
    houseOnly: boolean("house_only").notNull().default(false),
    /** aberto: a família vê e empresta; bloqueado: vê, mas só o dono empresta; escondido: só o dono vê. */
    privacy: text("privacy", { enum: ["aberto", "bloqueado", "escondido"] })
      .notNull()
      .default("aberto"),
    /** Quem mora com o dono tirou da estante. Some para todos, e o dono desfaz ou apaga de vez. */
    removedAt: when("removed_at"),
    createdAt: now("created_at"),
  },
  (t) => [index("book_owner_idx").on(t.ownerId)],
);

/** O que quem mora com o dono mudou e ele ainda não respondeu. before e after só têm os campos que mudaram. */
export const bookChange = pgTable("book_change", {
  bookId: uuid("book_id")
    .primaryKey()
    .references(() => book.id, { onDelete: "cascade" }),
  byIds: text("by_ids").array().notNull(),
  before: jsonb("before").$type<BookPatch>().notNull(),
  after: jsonb("after").$type<BookPatch>().notNull(),
  /** A foto da capa de antes, que sai de cover_photo quando a capa muda. */
  beforePhoto: bytes("before_photo"),
  updatedAt: now("updated_at"),
});
/** ownerId em before e after: o livro mudou de dono (pass-book.ts). Só em after: quem recebeu disse que não era dele, e o livro voltou. */
export type BookPatch = Partial<Pick<typeof book.$inferSelect, "title" | "author" | "genre" | "themes" | "notes" | "coverUrl" | "isbn" | "ownerId" | "houseOnly">>;

export const loan = pgTable(
  "loan",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    bookId: uuid("book_id")
      .notNull()
      .references(() => book.id, { onDelete: "cascade" }),
    /** Conta de quem pegou, quando a pessoa usa o app. */
    borrowerId: text("borrower_id").references(() => user.id, { onDelete: "set null" }),
    /** Pessoa sem conta. O nome fica copiado abaixo, caso o cadastro seja apagado. */
    personId: uuid("person_id").references(() => person.id, { onDelete: "set null" }),
    borrowerName: text("borrower_name").notNull(),
    contact: text("contact").notNull().default(""),
    address: text("address").notNull().default(""),
    dueOn: date("due_on", { mode: "string" }),
    lentAt: now("lent_at"),
    returnedAt: when("returned_at"),
    /** Alguém pediu o livro de volta. Quem está com ele vê o aviso até devolver. */
    recalledAt: when("recalled_at"),
    recalledBy: text("recalled_by").references(() => user.id, { onDelete: "set null" }),
  },
  (t) => [
    index("loan_book_idx").on(t.bookId),
    index("loan_borrower_idx").on(t.borrowerId),
    // Um livro físico só pode estar com uma pessoa por vez.
    uniqueIndex("loan_one_open_per_book").on(t.bookId).where(sql`${t.returnedAt} is null`),
  ],
);

/** Em quantos dias os livros de uma pessoa devem voltar, quando o empréstimo não tem data. Sem linha, vale o padrão. */
export const loanRule = pgTable(
  "loan_rule",
  {
    userId: text("user_id")
      .primaryKey()
      .references(() => user.id, { onDelete: "cascade" }),
    days: integer("days").notNull(),
  },
  (t) => [check("loan_rule_days", sql`${t.days} between 1 and 365`)],
);

/** Quem pediu para ler um livro, na ordem em que pediu. */
export const bookQueue = pgTable(
  "book_queue",
  {
    bookId: uuid("book_id")
      .notNull()
      .references(() => book.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    createdAt: now("created_at"),
  },
  (t) => [primaryKey({ columns: [t.bookId, t.userId] }), index("book_queue_user_idx").on(t.userId)],
);

/** O que cada pessoa quer ler, tendo o livro em casa ou não. A chave é o título sem acento nem pontuação. */
export const wish = pgTable(
  "wish",
  {
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    key: text("key").notNull(),
    title: text("title").notNull(),
    author: text("author").notNull().default(""),
    coverUrl: text("cover_url"),
    createdAt: now("created_at"),
  },
  (t) => [primaryKey({ columns: [t.userId, t.key] })],
);

/** O que a pessoa disse de cada sugestão: "Mais assim" (more) ou "Não é pra mim". Só ela vê. */
export const bookTaste = pgTable(
  "book_taste",
  {
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    key: text("key").notNull(),
    title: text("title").notNull(),
    author: text("author").notNull().default(""),
    genre: text("genre").notNull().default(""),
    more: boolean("more").notNull(),
    createdAt: now("created_at"),
  },
  (t) => [primaryKey({ columns: [t.userId, t.key] })],
);

/** Link público para recomendar um livro, com a avaliação de quem mandou. */
export const bookShare = pgTable(
  "book_share",
  {
    code: text("code").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    bookId: uuid("book_id")
      .notNull()
      .references(() => book.id, { onDelete: "cascade" }),
    /** O áudio da avaliação só vai junto se a pessoa quiser. */
    withAudio: boolean("with_audio").notNull().default(false),
    createdAt: now("created_at"),
  },
  (t) => [uniqueIndex("book_share_once").on(t.userId, t.bookId)],
);

/** Contas inventadas para experimentar o app. Só aparecem para quem pediu, que pode apagar todas. */
export const demoAccount = pgTable(
  "demo_account",
  {
    userId: text("user_id")
      .primaryKey()
      .references(() => user.id, { onDelete: "cascade" }),
    forUserId: text("for_user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
  },
  (t) => [index("demo_account_for_idx").on(t.forUserId)],
);

/** Listas pessoais: só quem criou vê. */
export const list = pgTable(
  "list",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    ownerId: text("owner_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    createdAt: now("created_at"),
  },
  (t) => [index("list_owner_idx").on(t.ownerId)],
);

export const listItem = pgTable(
  "list_item",
  {
    listId: uuid("list_id")
      .notNull()
      .references(() => list.id, { onDelete: "cascade" }),
    bookId: uuid("book_id")
      .notNull()
      .references(() => book.id, { onDelete: "cascade" }),
    addedAt: now("added_at"),
  },
  (t) => [primaryKey({ columns: [t.listId, t.bookId] }), index("list_item_book_idx").on(t.bookId)],
);

// ---- Leitura e avaliações ----

/** Cada vez que alguém leu um livro. Sem finishedAt, está lendo agora. */
export const reading = pgTable(
  "reading",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    bookId: uuid("book_id")
      .notNull()
      .references(() => book.id, { onDelete: "cascade" }),
    startedAt: now("started_at"),
    finishedAt: when("finished_at"),
    /** Falso: a pessoa só marcou que já leu. Aparece como lido e fica fora das badges, do nível, das disputas e da retrospectiva. */
    counts: boolean("counts").notNull().default(true),
  },
  (t) => [
    index("reading_book_idx").on(t.bookId),
    uniqueIndex("reading_one_open").on(t.userId, t.bookId).where(sql`${t.finishedAt} is null`),
  ],
);

/** O que a pessoa disse sobre ter lido o livro em um ano. Vale mais que a data da leitura, que em livro marcado depois é a do dia da marcação. */
export const readYear = pgTable(
  "read_year",
  {
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    bookId: uuid("book_id")
      .notNull()
      .references(() => book.id, { onDelete: "cascade" }),
    year: integer("year").notNull(),
    wasRead: boolean("was_read").notNull(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.bookId, t.year] }), index("read_year_book_idx").on(t.bookId)],
);

/** A opinião de uma pessoa sobre um livro. */
export const review = pgTable(
  "review",
  {
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    bookId: uuid("book_id")
      .notNull()
      .references(() => book.id, { onDelete: "cascade" }),
    /** Respostas de 1 a 5, por pergunta. */
    answers: jsonb("answers").$type<Record<string, number>>().notNull(),
    /** Perguntas que uma IA fez pelo que a pessoa contou. As respostas delas também ficam em answers. */
    questions: jsonb("questions").$type<ReviewQuestion[]>().notNull().default([]),
    /** Nota de 0 a 100, mostrada como 0 a 10. Vazia quando a pessoa só escreveu ou só gravou. */
    score: integer("score"),
    comment: text("comment").notNull().default(""),
    createdAt: now("created_at"),
    updatedAt: now("updated_at"),
  },
  (t) => [
    primaryKey({ columns: [t.userId, t.bookId] }),
    index("review_book_idx").on(t.bookId),
    check("review_score", sql`${t.score} between 0 and 100`),
  ],
);
export type ReviewQuestion = { id: string; text: string; about: string };

/** A resenha de uma pessoa sobre um livro, com título e texto, como em um blog. */
export const essay = pgTable(
  "essay",
  {
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    bookId: uuid("book_id")
      .notNull()
      .references(() => book.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    body: text("body").notNull(),
    createdAt: now("created_at"),
    updatedAt: now("updated_at"),
  },
  (t) => [primaryKey({ columns: [t.userId, t.bookId] }), index("essay_book_idx").on(t.bookId)],
);

/** O áudio da avaliação, à parte para as listas não o carregarem. */
export const reviewAudio = pgTable(
  "review_audio",
  {
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    bookId: uuid("book_id")
      .notNull()
      .references(() => book.id, { onDelete: "cascade" }),
    type: text("type").notNull(),
    data: bytes("data").notNull(),
    createdAt: now("created_at"),
  },
  (t) => [primaryKey({ columns: [t.userId, t.bookId] })],
);

/** Sem uso desde que a IA saiu do app, em 31/12/2026. As duas tabelas ficam para a migração não apagar nada. */
export const aiPause = pgTable("ai_pause", {
  kind: text("kind", { enum: ["texto", "voz"] }).primaryKey(),
  until: when("until").notNull(),
});

export const aiQuota = pgTable("ai_quota", {
  kind: text("kind", { enum: ["texto", "voz"] }).primaryKey(),
  remaining: integer("remaining").notNull(),
  limit: integer("limit").notNull(),
  at: now("at"),
});

/** Quem abriu o app em cada dia, para o painel de uso. Não guarda o que a pessoa viu. */
export const visit = pgTable(
  "visit",
  {
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    /** Dia de São Paulo. */
    day: date("day", { mode: "string" }).notNull(),
    lastAt: now("last_at"),
  },
  (t) => [primaryKey({ columns: [t.userId, t.day] }), index("visit_day_idx").on(t.day)],
);

/** Foto da capa tirada pelo dono, para o livro que nenhum catálogo tem. O id muda a cada foto, e o endereço também. */
export const coverPhoto = pgTable("cover_photo", {
  id: uuid("id").primaryKey().defaultRandom(),
  bookId: uuid("book_id")
    .notNull()
    .unique()
    .references(() => book.id, { onDelete: "cascade" }),
  data: bytes("data").notNull(),
  createdAt: now("created_at"),
});

// ---- Box, coleções e continuações ----

/** Livros que andam juntos, na ordem: um box, uma coleção ou uma série. */
export const bookSet = pgTable("book_set", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  kind: text("kind", { enum: ["box", "colecao", "serie"] }).notNull(),
  createdAt: now("created_at"),
});

/** Cada livro fica em um conjunto só. */
export const bookSetItem = pgTable(
  "book_set_item",
  {
    bookId: uuid("book_id")
      .primaryKey()
      .references(() => book.id, { onDelete: "cascade" }),
    setId: uuid("set_id")
      .notNull()
      .references(() => bookSet.id, { onDelete: "cascade" }),
    position: integer("position").notNull(),
  },
  (t) => [index("book_set_item_set_idx").on(t.setId)],
);

// ---- Planos de leitura e Bíblia ----

/** Capítulo da Bíblia que a pessoa leu. Sem dia, ela já tinha lido antes de usar o app. */
export const bibleRead = pgTable(
  "bible_read",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    /** Código do livro, como "gn" (src/lib/bible.ts). */
    book: text("book").notNull(),
    chapter: integer("chapter").notNull(),
    /** Dia de São Paulo. */
    day: date("day", { mode: "string" }),
    createdAt: now("created_at"),
  },
  (t) => [unique("bible_read_once").on(t.userId, t.book, t.chapter, t.day).nullsNotDistinct()],
);

/** Até que versículo a pessoa leu de um capítulo que ficou no meio. Quando ele acaba, entra em bible_read. */
export const bibleStop = pgTable(
  "bible_stop",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    book: text("book").notNull(),
    chapter: integer("chapter").notNull(),
    verse: integer("verse").notNull(),
    /** Dia de São Paulo. */
    day: date("day", { mode: "string" }).notNull(),
  },
  (t) => [unique("bible_stop_once").on(t.userId, t.book, t.chapter, t.day)],
);

/** Um plano da pessoa: livros em um ritmo, capítulos da Bíblia até uma data, ou os dois juntos. */
export const roadmap = pgTable(
  "roadmap",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    startsOn: date("starts_on", { mode: "string" }).notNull(),
    /** Dias da semana de leitura: 0 é domingo. */
    weekdays: integer("weekdays").array().notNull(),
    /** Quantos livros a cada quatro semanas. Vazio: o plano não tem livros. */
    pace: integer("pace"),
    /** O prazo dos livros. O ritmo escolhe a data ao criar, e depois só a pessoa muda: pôr ou tirar livros muda as páginas por dia. */
    booksEndsOn: date("books_ends_on", { mode: "string" }),
    /** O app escolhe a ordem, alternando grandes e pequenos, até a pessoa mexer nela. */
    autoOrder: boolean("auto_order").notNull().default(true),
    /** Livros da Bíblia no plano. Vazio: o plano não tem Bíblia. */
    bible: text("bible").array().notNull().default(sql`'{}'::text[]`),
    bibleEndsOn: date("bible_ends_on", { mode: "string" }),
    /** Antigo e Novo Testamento andando juntos, em vez de um depois do outro. */
    bibleMixed: boolean("bible_mixed").notNull().default(false),
    /** Na ordem dos acontecimentos, seja qual for o livro. */
    bibleTimeline: boolean("bible_timeline").notNull().default(false),
    /** Um plano pronto, como "mcheyne" (src/lib/ready-plans.ts). Vazio: a pessoa montou o dela. */
    bibleReady: text("bible_ready"),
    /** Ler de novo: o que foi lido antes do plano não conta. */
    bibleAgain: boolean("bible_again").notNull().default(false),
    /** O código do link para outra pessoa copiar o plano. Vazio: não está compartilhado. */
    shareCode: text("share_code").unique(),
    createdAt: now("created_at"),
  },
  (t) => [index("roadmap_user_idx").on(t.userId)],
);

/** Os dias em que a pessoa leu tudo o que o plano pediu. Fica guardado, porque a conta de cada dia muda quando o plano muda. */
export const roadmapDay = pgTable(
  "roadmap_day",
  {
    roadmapId: uuid("roadmap_id")
      .notNull()
      .references(() => roadmap.id, { onDelete: "cascade" }),
    day: date("day", { mode: "string" }).notNull(),
  },
  (t) => [primaryKey({ columns: [t.roadmapId, t.day] })],
);

/** Um livro do plano, na ordem. Pode ser da estante ou de Quero ler, por isso guarda título e autor. */
export const roadmapBook = pgTable(
  "roadmap_book",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    roadmapId: uuid("roadmap_id")
      .notNull()
      .references(() => roadmap.id, { onDelete: "cascade" }),
    bookId: uuid("book_id").references(() => book.id, { onDelete: "set null" }),
    title: text("title").notNull(),
    author: text("author").notNull().default(""),
    coverUrl: text("cover_url"),
    position: integer("position").notNull(),
    pages: integer("pages"),
    /** exata: da edição; cerca: de outra edição; minha: a pessoa informou. Vazio: ninguém sabe ainda. */
    pagesFrom: text("pages_from", { enum: ["exata", "cerca", "minha"] }),
    /** Quando os catálogos foram consultados, para não repetir. */
    pagesCheckedAt: when("pages_checked_at"),
    /** Página em que a pessoa parou. */
    page: integer("page").notNull().default(0),
    /** O dia em que a página mudou pela última vez, e onde a pessoa estava quando ele começou. */
    pageOn: date("page_on", { mode: "string" }),
    pageFrom: integer("page_from").notNull().default(0),
    doneOn: date("done_on", { mode: "string" }),
  },
  (t) => [index("roadmap_book_roadmap_idx").on(t.roadmapId)],
);

// ---- Hábito de leitura ----

/** Um check-in de leitura: marcado à mão ou salvo pelo modo concentração. Pode ter vários no mesmo dia. */
export const checkin = pgTable(
  "checkin",
  {
    /** Vem do aparelho, para uma tentativa repetida não contar duas vezes. */
    id: uuid("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    bookId: uuid("book_id").references(() => book.id, { onDelete: "set null" }),
    /** Dia de São Paulo. */
    day: date("day", { mode: "string" }).notNull(),
    minutes: integer("minutes").notNull().default(0),
    pages: integer("pages").notNull().default(0),
    chapters: integer("chapters").notNull().default(0),
    /** Blocos de concentração completos. */
    blocks: integer("blocks").notNull().default(0),
    note: text("note").notNull().default(""),
    /** Este check-in completou, ou veio depois de completa, a meta do dia do livro. */
    goalMet: boolean("goal_met").notNull().default(false),
    /** Badges ganhas com ele, como "sequencia:2". */
    won: text("won")
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
    createdAt: now("created_at"),
  },
  (t) => [
    index("checkin_user_day_idx").on(t.userId, t.day),
    check("checkin_amounts", sql`${t.minutes} >= 0 and ${t.pages} >= 0 and ${t.chapters} >= 0 and ${t.blocks} >= 0`),
  ],
);

/** Um grupo de disputa de leitura (na tela, "disputa"), com começo, fim e regras. */
export const challenge = pgTable(
  "challenge",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: text("name").notNull(),
    metric: text("metric", { enum: ["pontos", "dias", "minutos", "paginas", "livros"] })
      .notNull()
      .default("pontos"),
    /** Quantos pontos vale cada coisa. O que não está aqui não conta. Vazio nas antigas, que seguem metric. */
    rules: jsonb("rules").$type<Partial<Record<string, number>>>(),
    startsOn: date("starts_on", { mode: "string" }).notNull(),
    endsOn: date("ends_on", { mode: "string" }).notNull(),
    /** Só quem criou edita, chama gente e apaga. */
    ownerId: text("owner_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    createdAt: now("created_at"),
  },
  (t) => [check("challenge_dates", sql`${t.endsOn} >= ${t.startsOn}`)],
);

export const challengeMember = pgTable(
  "challenge_member",
  {
    challengeId: uuid("challenge_id")
      .notNull()
      .references(() => challenge.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    /** Vazio enquanto a pessoa não respondeu ao convite. */
    joinedAt: when("joined_at"),
  },
  (t) => [primaryKey({ columns: [t.challengeId, t.userId] }), index("challenge_member_user_idx").on(t.userId)],
);

/** A meta de leitura de um livro: quanto por dia e, se a pessoa quiser, os capítulos dele. */
export const readingGoal = pgTable(
  "reading_goal",
  {
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    bookId: uuid("book_id")
      .notNull()
      .references(() => book.id, { onDelete: "cascade" }),
    unit: text("unit", { enum: ["capitulos", "paginas", "minutos"] }).notNull(),
    perDay: integer("per_day").notNull(),
    /** Quantos capítulos o livro tem. 0: a pessoa não disse. */
    chapters: integer("chapters").notNull().default(0),
    /** Os nomes deles, na ordem. Vazio: aparecem só os números. */
    names: text("names")
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
    /** Capítulos lidos fora dos check-ins feitos depois de createdAt. Os lidos são estes mais os dos check-ins. */
    before: integer("before").notNull().default(0),
    createdAt: now("created_at"),
  },
  (t) => [primaryKey({ columns: [t.userId, t.bookId] }), check("reading_goal_amounts", sql`${t.perDay} > 0 and ${t.chapters} >= 0`)],
);

// ---- Quiz do livro ----

/** As perguntas de uma obra ou de um capítulo, feitas uma vez por quem já leu, e iguais para todo mundo. Sem perguntas: foram apagadas, ou a antiga IA do app não conhecia o livro. */
export const bookQuiz = pgTable("book_quiz", {
  key: text("key").primaryKey(),
  questions: jsonb("questions").$type<QuizQuestion[]>().notNull(),
  /** Quem criou. Vazio nas que a antiga IA do app fez. Não responde às próprias perguntas. */
  createdBy: text("created_by").references(() => user.id, { onDelete: "set null" }),
  createdAt: now("created_at"),
});
export type QuizQuestion = { text: string; options: string[]; answer: number; /** Alguém avisou que está errada: não conta para ninguém. */ voided?: boolean };

/** As respostas de uma pessoa. Só dá para responder uma vez. */
export const quizResult = pgTable(
  "quiz_result",
  {
    key: text("key")
      .notNull()
      .references(() => bookQuiz.key, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    answers: integer("answers").array().notNull(),
    /** Dia de São Paulo. */
    day: date("day", { mode: "string" }).notNull(),
  },
  (t) => [primaryKey({ columns: [t.key, t.userId] }), index("quiz_result_user_idx").on(t.userId)],
);

// ---- Páginas ----

/** Quantas páginas um livro tem, segundo os catálogos, igual para todo mundo. Sem páginas: ninguém soube dizer quando foi procurado. */
export const bookPages = pgTable("book_pages", {
  /** isbn:<número>, que é a edição, ou título e autor. */
  key: text("key").primaryKey(),
  pages: integer("pages"),
  /** Da edição da pessoa, e não de outra. */
  exact: boolean("exact").notNull().default(false),
  checkedAt: now("checked_at"),
});

/** Páginas cronometradas de uma vez, de onde sai quanto a pessoa leva no livro inteiro. */
export const pageTiming = pgTable(
  "page_timing",
  {
    /** Vem do aparelho, para uma tentativa repetida não contar duas vezes. */
    id: uuid("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    /** Vazio quando ela mediu sem escolher um livro. */
    bookId: uuid("book_id").references(() => book.id, { onDelete: "set null" }),
    seconds: integer("seconds").notNull(),
    pages: integer("pages").notNull(),
    /** Quantas páginas o livro tem, segundo a pessoa. */
    bookPages: integer("book_pages"),
    createdAt: now("created_at"),
  },
  (t) => [index("page_timing_user_idx").on(t.userId, t.bookId), check("page_timing_amounts", sql`${t.seconds} > 0 and ${t.pages} > 0`)],
);

/** Badges que a própria pessoa marcou como feitas (todo-badges.ts). year é o ano em que valeu, porque feriado conta uma vez por ano. As que o app percebe sozinho não entram aqui. */
export const yearMark = pgTable(
  "year_mark",
  {
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    year: integer("year").notNull(),
    badge: text("badge").notNull(),
    day: date("day", { mode: "string" }).notNull(),
    /** Lembrança que só a pessoa vê. */
    note: text("note").notNull().default(""),
    createdAt: now("created_at"),
  },
  (t) => [primaryKey({ columns: [t.userId, t.year, t.badge] })],
);

/** Livros novos cuja relação com a Bíblia o Claude pesquisa fora do app. Cada obra é pesquisada uma vez, tenha relação ou não. */
export const bibleResearch = pgTable("bible_research", {
  /** Título e autor (researchKey). */
  key: text("key").primaryKey(),
  title: text("title").notNull(),
  author: text("author").notNull().default(""),
  /** Do que a obra trata e em que passagens se apoia, no formato de bible-links.ts. */
  direct: text("direct").notNull().default(""),
  theme: text("theme").notNull().default(""),
  /** O último pedido, a senha dele embaralhada e quantos já foram feitos. */
  askedAt: now("asked_at"),
  ticket: text("ticket").notNull(),
  tries: integer("tries").notNull().default(1),
  /** Quando a resposta chegou. */
  foundAt: when("found_at"),
});
