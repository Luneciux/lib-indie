import { and, eq, inArray, sql } from "drizzle-orm";
import type { Db } from "@/db";
import { bibleRead, bibleStop } from "@/db/schema";
import { bibleBook, chapterNames } from "./bible";
import type { Slice } from "./bible-ready";
import { versesIn } from "./bible-verses";
import { setDayCheckin } from "./checkins";
import { addDays, today } from "./dates";
import { UserError } from "./library";
import type { Mark } from "./offline-marks";
import { isDay } from "./plan-days";

export const getBibleReads = (db: Db, userId: string) =>
  db.select({ book: bibleRead.book, chapter: bibleRead.chapter, day: bibleRead.day }).from(bibleRead).where(eq(bibleRead.userId, userId));

export const getBibleStops = (db: Db, userId: string) =>
  db.select({ book: bibleStop.book, chapter: bibleStop.chapter, verse: bibleStop.verse, day: bibleStop.day }).from(bibleStop).where(eq(bibleStop.userId, userId));

/** hoje: li agora; antes: já tinha lido, sem data; desfazer: tira só a marca de hoje; nunca: não li. */
export type ChapterMark = "hoje" | "antes" | "desfazer" | "nunca";

function checked(book: string, chapters: number[]) {
  const found = bibleBook(book);
  const picked = [...new Set(chapters)];
  if (!found || picked.some((c) => !Number.isInteger(c) || c < 1 || c > found.chapters)) throw new UserError("Esse capítulo não existe.");
  return picked;
}

/** day é o dia de quem leu: só muda para o que foi marcado sem internet e chegou depois. */
export async function markChapters(db: Db, userId: string, book: string, chapters: number[], mark: ChapterMark, day = today()) {
  const picked = checked(book, chapters);
  if (!picked.length) return;
  const mine = and(eq(bibleRead.userId, userId), eq(bibleRead.book, book), inArray(bibleRead.chapter, picked));
  if (mark === "nunca") await forget(db, userId, book, picked);
  else if (mark === "desfazer") await db.delete(bibleRead).where(and(mine, eq(bibleRead.day, day)));
  else if (mark === "hoje") await db.insert(bibleRead).values(picked.map((chapter) => ({ userId, book, chapter, day }))).onConflictDoNothing();
  else return addBefore(db, userId, [{ book, chapters: picked }]);
  if (mark !== "nunca") await tellDays(db, userId, [day]);
}

/** Marca ou desmarca um trecho de hoje. Capítulo que acabou conta como lido, e o que ficou no meio guarda o versículo. */
export async function markPassage(db: Db, userId: string, slices: Slice[], done: boolean, day = today()) {
  if (!slices.length || slices.length > 200) throw new UserError("Esse trecho não existe.");
  for (const s of slices) {
    checked(s.book, [s.chapter]);
    if (!Number.isInteger(s.from) || !Number.isInteger(s.to) || s.from < 1 || s.to < s.from || s.to > versesIn(s.book, s.chapter)) throw new UserError("Esse trecho não existe.");
  }
  const ended = slices.filter((s) => s.to === versesIn(s.book, s.chapter));
  await db.transaction(async (tx) => {
    for (const s of slices.filter((x) => !ended.includes(x))) {
      // Desmarcar volta ao versículo de antes deste trecho.
      const verse = done ? s.to : s.from - 1;
      if (verse < 1) await tx.delete(bibleStop).where(and(eq(bibleStop.userId, userId), eq(bibleStop.book, s.book), eq(bibleStop.chapter, s.chapter), eq(bibleStop.day, day)));
      else
        await tx
          .insert(bibleStop)
          .values({ userId, book: s.book, chapter: s.chapter, verse, day })
          .onConflictDoUpdate({ target: [bibleStop.userId, bibleStop.book, bibleStop.chapter, bibleStop.day], set: { verse: done ? sql`greatest(${bibleStop.verse}, ${verse})` : verse } });
    }
  });
  for (const book of new Set(ended.map((s) => s.book))) await markChapters(db, userId, book, ended.filter((s) => s.book === book).map((s) => s.chapter), done ? "hoje" : "desfazer", day);
}

/** Por quantos dias uma marca feita sem internet ainda vale quando chega. */
const LATEST = 60;

/** Uma marca feita sem internet, no dia em que a pessoa leu. */
export async function saveMark(db: Db, userId: string, { day, on, book, chapter, slice }: Omit<Mark, "user">) {
  if (typeof day !== "string" || !isDay(day) || day > today() || day < addDays(today(), -LATEST)) throw new UserError("Dia inválido.");
  if (slice) return markPassage(db, userId, [{ book: String(slice.book), chapter: Number(slice.chapter), from: Number(slice.from), to: Number(slice.to), end: Boolean(slice.end) }], Boolean(on), day);
  return markChapters(db, userId, String(book), [Number(chapter)], on ? "hoje" : "desfazer", day);
}

/** Marca capítulos de vários livros de uma vez, como os de um momento da história. */
export async function markPassages(db: Db, userId: string, passages: { book: string; chapters: number[] }[], mark: "hoje" | "desfazer") {
  const byBook = new Map<string, number[]>();
  for (const p of passages) byBook.set(p.book, [...(byBook.get(p.book) ?? []), ...p.chapters]);
  for (const [book, chapters] of byBook) checked(book, chapters);
  for (const [book, chapters] of byBook) await markChapters(db, userId, book, chapters, mark);
}

/** Desmarca de vez, e acerta os check-ins dos dias em que estes capítulos contaram. */
async function forget(db: Db, userId: string, book: string, chapters: number[]) {
  await db.delete(bibleStop).where(and(eq(bibleStop.userId, userId), eq(bibleStop.book, book), inArray(bibleStop.chapter, chapters)));
  const gone = await db.delete(bibleRead).where(and(eq(bibleRead.userId, userId), eq(bibleRead.book, book), inArray(bibleRead.chapter, chapters))).returning({ day: bibleRead.day });
  await tellDays(db, userId, [...new Set(gone.flatMap((r) => r.day ?? []))]);
}

/** O que foi lido da Bíblia em um dia entra na sequência e nos pontos dele. */
async function tellDays(db: Db, userId: string, days: string[]) {
  for (const day of days) {
    const read = await db.select({ book: bibleRead.book, chapter: bibleRead.chapter }).from(bibleRead).where(and(eq(bibleRead.userId, userId), eq(bibleRead.day, day)));
    await setDayCheckin(db, userId, { source: "biblia", day, chapters: read.length, note: chapterNames(read) });
  }
}

/** "Já tinha lido" só vale para o que não tem marca nenhuma: a data de uma leitura feita aqui não se perde. */
async function addBefore(db: Db, userId: string, books: { book: string; chapters: number[] }[]) {
  const known = new Set((await getBibleReads(db, userId)).map((r) => `${r.book} ${r.chapter}`));
  const fresh = books.flatMap(({ book, chapters }) => chapters.filter((c) => !known.has(`${book} ${c}`)).map((chapter) => ({ userId, book, chapter, day: null })));
  if (fresh.length) await db.insert(bibleRead).values(fresh).onConflictDoNothing();
}

/** Marca livros inteiros como já lidos, e desmarca por completo os que saíram. */
export async function setBibleBooks(db: Db, userId: string, read: string[], unread: string[]) {
  const all = (id: string) => ({ book: id, chapters: Array.from({ length: bibleBook(id)?.chapters ?? 0 }, (_, i) => i + 1) });
  if ([...read, ...unread].some((id) => !bibleBook(id))) throw new UserError("Esse livro não existe.");
  for (const id of unread) await forget(db, userId, id, all(id).chapters);
  if (read.length) await addBefore(db, userId, read.map(all));
}
