import { and, asc, desc, eq, inArray, isNull, notInArray } from "drizzle-orm";
import type { Db } from "@/db";
import {
  book,
  bookQueue,
  challenge,
  challengeMember,
  checkin,
  demoAccount,
  essay,
  family,
  familyHouse,
  familyInvite,
  familyMember,
  friendRequest,
  friendship,
  house,
  loan,
  person,
  reading,
  resident,
  review,
  user,
  wish,
} from "@/db/schema";
import { addDays, today } from "./dates";
import { openLibraryCover } from "./covers";
import { getMyHouse, UserError } from "./library";
import { scoreFrom } from "./review-score";
import { titleKey } from "./title";

// Contas, casas, famílias e livros inventados, para experimentar o app sem mexer nos dados de verdade.
// Ninguém entra nessas contas, porque elas não têm senha. Só quem as criou acha elas na busca, e apaga tudo de uma vez.

type Who = "lucia" | "beto" | "carla" | "rafa" | "marina" | "igor" | "sofia" | "bruno" | "tereza" | "davi" | "helena" | "caio";
const NAMES: Record<Who, string> = {
  lucia: "Lúcia (teste)",
  beto: "Beto (teste)",
  carla: "Carla (teste)",
  rafa: "Rafa (teste)",
  marina: "Marina (teste)",
  igor: "Igor (teste)",
  sofia: "Sofia (teste)",
  bruno: "Bruno (teste)",
  tereza: "Tereza (teste)",
  davi: "Davi (teste)",
  helena: "Helena (teste)",
  caio: "Caio (teste)",
};

const BOOKS: [owner: Who, title: string, author: string, genre: string, cover: number][] = [
  ["lucia", "Capitães da Areia", "Jorge Amado", "Romance", 14832770],
  ["lucia", "A Hora da Estrela", "Clarice Lispector", "Romance", 14565305],
  ["lucia", "Vidas Secas", "Graciliano Ramos", "Romance", 14618961],
  ["lucia", "O Cortiço", "Aluísio Azevedo", "Romance", 8176059],
  ["lucia", "O Auto da Compadecida", "Ariano Suassuna", "Teatro", 3908450],
  ["lucia", "Orgulho e Preconceito", "Jane Austen", "Romance", 15253181],
  ["beto", "O Hobbit", "J. R. R. Tolkien", "Fantasia", 14849956],
  ["beto", "Duna", "Frank Herbert", "Ficção científica", 15774906],
  ["beto", "Fahrenheit 451", "Ray Bradbury", "Ficção científica", 15235399],
  ["beto", "Cem Anos de Solidão", "Gabriel García Márquez", "Romance", 12369684],
  ["carla", "O Conto da Aia", "Margaret Atwood", "Ficção científica", 12375307],
  ["carla", "O Pequeno Príncipe", "Antoine de Saint-Exupéry", "Infantojuvenil", 15096605],
  ["carla", "Vidas Secas", "Graciliano Ramos", "Romance", 14618961],
  ["sofia", "A Metamorfose", "Franz Kafka", "Romance", 15257433],
  ["sofia", "O Alquimista", "Paulo Coelho", "Romance", 12372777],
  ["marina", "Grande Sertão: Veredas", "João Guimarães Rosa", "Romance", 15236171],
  ["marina", "Quarto de Despejo", "Carolina Maria de Jesus", "Biografia e memórias", 14510512],
  ["marina", "Laços de Família", "Clarice Lispector", "Contos e crônicas", 13679980],
  ["igor", "1984", "George Orwell", "Ficção científica", 12919343],
  ["igor", "Ensaio Sobre a Cegueira", "José Saramago", "Romance", 14618040],
  ["igor", "O Nome do Vento", "Patrick Rothfuss", "Fantasia", 13234856],
  ["bruno", "Fahrenheit 451", "Ray Bradbury", "Ficção científica", 15235399],
  ["bruno", "O Hobbit", "J. R. R. Tolkien", "Fantasia", 14849956],
  ["tereza", "A Hora da Estrela", "Clarice Lispector", "Romance", 14565305],
  ["tereza", "O Cortiço", "Aluísio Azevedo", "Romance", 8176059],
  ["davi", "O Pequeno Príncipe", "Antoine de Saint-Exupéry", "Infantojuvenil", 15096605],
  ["helena", "Laços de Família", "Clarice Lispector", "Contos e crônicas", 13679980],
  ["helena", "1984", "George Orwell", "Ficção científica", 12919343],
  ["caio", "Sapiens", "Yuval Noah Harari", "História", 14540965],
  ["caio", "O Nome do Vento", "Patrick Rothfuss", "Fantasia", 13234856],
  ["rafa", "Sapiens", "Yuval Noah Harari", "História", 14540965],
  ["rafa", "A Revolução dos Bichos", "George Orwell", "Romance", 15109351],
];

const REVIEWS: [who: Who, owner: Who, title: string, answers: Record<string, number>, comment: string][] = [
  ["lucia", "lucia", "Capitães da Areia", { geral: 5, historia: 5, personagens: 5, recomenda: 5 }, "Li na escola e reli agora. Continua emocionando."],
  ["beto", "lucia", "Capitães da Areia", { geral: 4, personagens: 5, ritmo: 3, recomenda: 4 }, "Personagens ótimos, o meio é mais lento."],
  ["beto", "beto", "Duna", { geral: 5, historia: 5, ritmo: 3, recomenda: 4 }, "Demora para engrenar, mas depois não dá para largar."],
  ["carla", "carla", "O Conto da Aia", { geral: 4, historia: 5, final: 3, recomenda: 4 }, "Pesado e muito atual."],
  ["marina", "marina", "Quarto de Despejo", { geral: 5, escrita: 5, recomenda: 5 }, "Todo mundo deveria ler."],
  ["marina", "marina", "Grande Sertão: Veredas", { geral: 5, escrita: 5, ritmo: 2, recomenda: 4 }, "Difícil no começo, e depois vira música."],
  ["igor", "igor", "1984", { geral: 5, historia: 5, final: 5, recomenda: 5 }, "Fiquei pensando nele por semanas."],
  ["igor", "igor", "O Nome do Vento", { geral: 4, historia: 5, final: 3, recomenda: 4 }, ""],
  ["marina", "igor", "1984", { geral: 4, historia: 5, final: 4, recomenda: 4 }, "Li por causa do Igor. Valeu."],
  ["bruno", "bruno", "O Hobbit", { geral: 5, historia: 5, personagens: 5, recomenda: 5 }, "Leio para o Davi antes de dormir."],
  ["davi", "davi", "O Pequeno Príncipe", { geral: 5, recomenda: 5 }, "Gostei da raposa."],
  ["tereza", "tereza", "A Hora da Estrela", { geral: 5, escrita: 5, ritmo: 4, recomenda: 5 }, "Curto e enorme."],
  ["helena", "helena", "Laços de Família", { geral: 4, escrita: 5, recomenda: 4 }, "Um conto por noite."],
  ["caio", "caio", "O Nome do Vento", { geral: 5, historia: 5, final: 4, recomenda: 5 }, "Quero o terceiro livro."],
  ["rafa", "rafa", "Sapiens", { geral: 4, historia: 4, recomenda: 5 }, "Bom para conversar depois."],
];

const ESSAYS: [who: Who, owner: Who, title: string, name: string, body: string][] = [
  [
    "lucia",
    "lucia",
    "Capitães da Areia",
    "Os meninos que não me largam",
    "Li este livro na escola, obrigada, e não entendi metade. Reli agora e foi outro livro.\n\nO que mais me pegou foi a liberdade daqueles meninos misturada com o abandono. A gente ri com eles e, na página seguinte, lembra que são crianças sozinhas.\n\nNão é uma leitura leve, mas anda rápido. Eu indicaria para quem acha que livro de escola é chato.",
  ],
  [
    "igor",
    "igor",
    "1984",
    "Fiquei olhando torto para a televisão",
    "Demorei para começar porque achava que já sabia a história de tanto ouvir falar. Não sabia.\n\nO livro é seco, e é isso que assusta. Passei semanas pensando nele, e ainda penso.",
  ],
];

/** O que cada um quer ler. */
const WISHES: [who: Who, title: string][] = [
  ["lucia", "Quarto de Despejo"],
  ["beto", "O Nome do Vento"],
  ["carla", "1984"],
  ["marina", "Duna"],
  ["marina", "O Conto da Aia"],
  ["igor", "Capitães da Areia"],
  ["bruno", "Duna"],
  ["tereza", "Laços de Família"],
  ["davi", "O Hobbit"],
  ["helena", "Quarto de Despejo"],
  ["caio", "Fahrenheit 451"],
  ["rafa", "Cem Anos de Solidão"],
];

const ago = (days: number) => new Date(Date.now() - days * 86_400_000);

/** As contas de teste desta pessoa. */
export async function getDemo(db: Db, userId: string) {
  const rows = await db.select({ id: demoAccount.userId }).from(demoAccount).where(eq(demoAccount.forUserId, userId));
  return rows.map((r) => r.id);
}

export async function createDemo(db: Db, userId: string) {
  if ((await getDemo(db, userId)).length) throw new UserError("Os dados de teste já estão aí.");
  const home = await getMyHouse(db, userId);
  if (!home) throw new UserError("Cadastre a sua casa primeiro.");
  // Um livro meu, para a fila de alguém aparecer nele. O livro em si não muda.
  const [mine] = await db
    .select({ id: book.id })
    .from(book)
    .leftJoin(loan, and(eq(loan.bookId, book.id), isNull(loan.returnedAt)))
    .where(and(eq(book.ownerId, userId), eq(book.privacy, "aberto"), eq(book.houseOnly, false), isNull(loan.id)))
    .orderBy(desc(book.createdAt), asc(book.id))
    .limit(1);

  await db.transaction(async (tx) => {
    const ids = Object.fromEntries(Object.keys(NAMES).map((who) => [who, crypto.randomUUID()])) as Record<Who, string>;
    await tx.insert(user).values(
      Object.entries(NAMES).map(([who, name]) => ({ id: ids[who as Who], name, email: `${who}.${ids[who as Who].slice(0, 8)}@exemplo.invalid` })),
    );
    await tx.insert(demoAccount).values(Object.values(ids).map((id) => ({ userId: id, forUserId: userId })));

    const addHouse = async (name: string, address: string, ...people: Who[]) => {
      const [created] = await tx.insert(house).values({ name, address }).returning({ id: house.id });
      await tx.insert(resident).values(people.map((who, i) => ({ userId: ids[who], houseId: created!.id, isOwner: i === 0 })));
      return created!.id;
    };
    const vo = await addHouse("Casa da vó (teste)", "Rua das Flores, 10", "lucia");
    const casal = await addHouse("Beto e Carla (teste)", "Rua do Sol, 25", "beto", "carla");
    const sofia = await addHouse("Casa da Sofia (teste)", "", "sofia");
    const souza = await addHouse("Casa dos Souza (teste)", "", "marina", "igor");
    const rafa = await addHouse("Casa do Rafa (teste)", "", "rafa");

    type Member = { userId: string; role?: "dono" | "admin" | "membro"; sharesBooks?: boolean };
    const addFamily = async (name: string, city: string, houses: string[], members: Member[]) => {
      const [created] = await tx.insert(family).values({ name, city }).returning({ id: family.id });
      const familyId = created!.id;
      await tx.insert(familyHouse).values(houses.map((houseId) => ({ familyId, houseId })));
      await tx.insert(familyMember).values(members.map((m) => ({ ...m, familyId })));
      return familyId;
    };
    // Uma família em que sou dono, com um admin, e outra em que sou só membro.
    await addFamily("Silva (teste)", "", [home.id, vo, casal], [
      { userId, role: "dono" },
      { userId: ids.beto, role: "admin" },
      { userId: ids.lucia },
      { userId: ids.carla },
    ]);
    await addFamily("Primos (teste)", "", [home.id, casal, sofia], [
      { userId: ids.beto, role: "dono" },
      { userId },
      { userId: ids.sofia, sharesBooks: false },
    ]);
    // Famílias dos amigos, de que eu não faço parte.
    await addFamily("Souza (teste)", "Recife", [souza], [{ userId: ids.marina, role: "dono" }, { userId: ids.igor }]);
    await addFamily("Lima (teste)", "Salvador", [await addHouse("Casa dos Lima (teste)", "", "bruno", "tereza", "davi")], [
      { userId: ids.bruno, role: "dono" },
      { userId: ids.tereza },
      { userId: ids.davi },
    ]);
    await addFamily("Costa (teste)", "Curitiba", [await addHouse("Casa dos Costa (teste)", "", "helena", "caio")], [
      { userId: ids.helena, role: "dono" },
      { userId: ids.caio },
    ]);
    const clube = await addFamily("Clube do livro (teste)", "", [rafa], [{ userId: ids.rafa, role: "dono" }]);
    await tx.insert(familyInvite).values({ familyId: clube, fromUserId: ids.rafa, toUserId: userId });
    await tx.insert(friendRequest).values({ fromUserId: ids.igor, toUserId: userId });
    await tx.insert(friendship).values(
      [ids.rafa, ids.marina, ids.bruno, ids.helena].map((id) => (userId < id ? { userA: userId, userB: id } : { userA: id, userB: userId })),
    );

    const created = await tx
      .insert(book)
      .values(
        BOOKS.map(([owner, title, author, genre, cover], i) => ({
          ownerId: ids[owner],
          title,
          author,
          genre,
          coverUrl: openLibraryCover(cover),
          coverCheckedAt: new Date(),
          genreCheckedAt: new Date(),
          createdAt: ago(60 + i),
        })),
      )
      .returning({ id: book.id, title: book.title, ownerId: book.ownerId });
    const of = (title: string, owner?: Who) => created.find((b) => b.title === title && (!owner || b.ownerId === ids[owner]))!.id;

    const [me] = await tx.select({ name: user.name }).from(user).where(eq(user.id, userId));
    await tx.insert(loan).values([
      // Passou do prazo e está comigo.
      { bookId: of("O Auto da Compadecida"), borrowerId: userId, borrowerName: me!.name, lentAt: ago(31) },
      // Está comigo, e a Carla pediu de volta antes do prazo.
      { bookId: of("O Hobbit"), borrowerId: userId, borrowerName: me!.name, lentAt: ago(6), recalledAt: ago(1), recalledBy: ids.carla },
      // Está há muito tempo com o Beto, para eu pedir de volta.
      { bookId: of("Orgulho e Preconceito"), borrowerId: ids.beto, borrowerName: NAMES.beto, lentAt: ago(45) },
      // Emprestado e com fila.
      { bookId: of("Capitães da Areia"), borrowerId: ids.carla, borrowerName: NAMES.carla, lentAt: ago(5) },
      { bookId: of("A Hora da Estrela"), borrowerId: ids.beto, borrowerName: NAMES.beto, lentAt: ago(90), returnedAt: ago(70) },
    ]);
    await tx.insert(bookQueue).values([
      { bookId: of("Capitães da Areia"), userId: ids.beto, createdAt: ago(3) },
      { bookId: of("Capitães da Areia"), userId, createdAt: ago(2) },
      // Já voltou, e é a minha vez.
      { bookId: of("Duna"), userId, createdAt: ago(4) },
      { bookId: of("Duna"), userId: ids.lucia, createdAt: ago(1) },
      ...(mine
        ? [
            { bookId: mine.id, userId: ids.carla, createdAt: ago(2) },
            { bookId: mine.id, userId: ids.lucia, createdAt: ago(1) },
          ]
        : []),
    ]);
    await tx.insert(wish).values(
      WISHES.map(([who, title]) => {
        const [, , author, , cover] = BOOKS.find((b) => b[1] === title)!;
        return { userId: ids[who], key: titleKey(title), title, author, coverUrl: openLibraryCover(cover) };
      }),
    );
    await tx.insert(reading).values([
      { userId: ids.igor, bookId: of("Ensaio Sobre a Cegueira"), startedAt: ago(5) },
      { userId: ids.marina, bookId: of("Laços de Família", "marina"), startedAt: ago(40), finishedAt: ago(20) },
      { userId: ids.tereza, bookId: of("O Cortiço", "tereza"), startedAt: ago(8) },
      { userId: ids.caio, bookId: of("Sapiens", "caio"), startedAt: ago(50), finishedAt: ago(30) },
      { userId: ids.carla, bookId: of("Capitães da Areia"), startedAt: ago(4) },
      { userId: ids.lucia, bookId: of("Vidas Secas", "lucia"), startedAt: ago(2) },
    ]);
    // Quem lê, e há quantos dias foi cada check-in.
    const HABITS: [who: Who, title: string, minutes: number, days: number[]][] = [
      ["lucia", "Vidas Secas", 25, [0, 1, 2, 3, 4, 5, 6, 7]],
      ["beto", "Duna", 40, [1, 2, 5]],
      ["carla", "Capitães da Areia", 15, [0, 1, 3]],
      ["marina", "Laços de Família", 30, [0, 2, 4]],
      ["rafa", "Sapiens", 50, [3]],
    ];
    await tx.insert(checkin).values(
      HABITS.flatMap(([who, title, minutes, days]) =>
        days.map((d) => ({ id: crypto.randomUUID(), userId: ids[who], bookId: of(title), day: addDays(today(), -d), minutes, pages: Math.round(minutes / 2), createdAt: ago(d) })),
      ),
    );
    const [cup] = await tx
      .insert(challenge)
      .values({ name: "Verão de leitura (teste)", startsOn: addDays(today(), -7), endsOn: addDays(today(), 14), ownerId: ids.lucia })
      .returning({ id: challenge.id });
    await tx.insert(challengeMember).values([
      ...[ids.lucia, ids.beto, ids.carla].map((id) => ({ challengeId: cup!.id, userId: id, joinedAt: new Date() })),
      { challengeId: cup!.id, userId },
    ]);
    await tx.insert(review).values(
      REVIEWS.map(([who, owner, title, answers, comment], i) => ({
        userId: ids[who],
        bookId: of(title, owner),
        answers,
        score: scoreFrom(answers)!,
        comment,
        updatedAt: ago(10 + i),
      })),
    );
    await tx.insert(essay).values(
      ESSAYS.map(([who, owner, book, title, body], i) => ({ userId: ids[who], bookId: of(book, owner), title, body, createdAt: ago(9 + i), updatedAt: ago(9 + i) })),
    );
  });
}

/** Apaga as contas de teste e tudo que é delas. O que é de contas de verdade fica. */
export async function deleteDemo(db: Db, userId: string) {
  const ids = await getDemo(db, userId);
  if (!ids.length) return;
  await db.transaction(async (tx) => {
    // Livro meu que emprestei para uma conta de teste volta para casa, sem ficar no histórico.
    await tx.delete(loan).where(inArray(loan.borrowerId, ids));
    const families = await tx.selectDistinct({ id: familyMember.familyId }).from(familyMember).where(inArray(familyMember.userId, ids));
    const houses = await tx.selectDistinct({ id: resident.houseId }).from(resident).where(inArray(resident.userId, ids));
    // Família ou casa em que entrou alguém de verdade continua, só sem as contas de teste.
    const realFamilies = await tx
      .selectDistinct({ id: familyMember.familyId })
      .from(familyMember)
      .where(notInArray(familyMember.userId, [userId, ...ids]));
    const realHouses = await tx.selectDistinct({ id: resident.houseId }).from(resident).where(notInArray(resident.userId, ids));
    const gone = families.filter((f) => !realFamilies.some((r) => r.id === f.id)).map((f) => f.id);
    const empty = houses.filter((h) => !realHouses.some((r) => r.id === h.id)).map((h) => h.id);
    if (empty.length) await tx.update(person).set({ houseId: null }).where(inArray(person.houseId, empty));
    if (gone.length) await tx.delete(family).where(inArray(family.id, gone));
    if (empty.length) await tx.delete(house).where(inArray(house.id, empty));
    await tx.delete(user).where(inArray(user.id, ids));
  });
}
