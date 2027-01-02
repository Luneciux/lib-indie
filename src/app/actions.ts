"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { getDb } from "@/db";
import { appUrl, getAuth } from "@/lib/auth";
import { lookUp } from "@/lib/book-search";
import * as essays from "@/lib/essays";
import * as clearing from "@/lib/clear-history";
import { findIsbn } from "@/lib/find-isbn";
import { createDemo, deleteDemo } from "@/lib/demo";
import * as roles from "@/lib/family-roles";
import * as owners from "@/lib/house-owner";
import * as lending from "@/lib/lending";
import { checkFace, MAX_PHOTO, type Face } from "@/lib/face";
import { setPersonFace } from "@/lib/person-photo";
import * as lib from "@/lib/library";
import * as listView from "@/lib/list-view";
import * as lists from "@/lib/lists";
import { claimPerson, mergeFamilies as merge, type MergeInput, type MergeTarget } from "@/lib/merge";
import { importBooks, setCopies as copies, type BookFix, type ImportBook } from "@/lib/copies";
import * as profiles from "@/lib/profile";
import * as todoMarks from "@/lib/todo-marks";
import { newBadges, type Won } from "@/lib/badges";
import * as checkins from "@/lib/checkins";
import * as goals from "@/lib/goals";
import * as quizzes from "@/lib/quiz";
import * as retro from "@/lib/retro-books";
import * as pace from "@/lib/page-pace";
import * as reads from "@/lib/reading";
import { finishBook } from "@/lib/finish";
import * as planLink from "@/lib/plan-link";
import { savePlanDays } from "@/lib/plan-progress";
import { createResetToken } from "@/lib/reset-link";
import { isAdmin } from "@/lib/usage";
import { safePath } from "@/lib/safe-path";
import { readPoints } from "@/lib/rules";
import { requireUser } from "@/lib/session";
import * as setup from "@/lib/setup";
import { setMark } from "@/lib/book-taste";
import { getRowsInput, moreLike, type RowBook } from "@/lib/reader-rows";
import { saveLoved, savePicks, saveTaste, setChristian, type TasteInput } from "@/lib/taste";
import * as shares from "@/lib/shares";
import * as sets from "@/lib/book-sets";
import * as houseEdits from "@/lib/house-edits";
import * as passing from "@/lib/pass-book";
import * as wishes from "@/lib/wishes";
import { readyRoute, type RouteStop, type Slice } from "@/lib/bible-ready";
import { CHOICES } from "@/lib/ready-plans";
import { daysBetween, isDay } from "@/lib/plan-days";
import * as bibleReads from "@/lib/bible-reads";
import * as plans from "@/lib/roadmaps";

export type Result = { error?: string; url?: string; info?: string };

/** Roda a ação com o usuário logado e devolve erros conhecidos como texto. */
async function run(work: (userId: string) => Promise<Result | void>): Promise<Result> {
  const user = await requireUser();
  try {
    const result = await work(user.id);
    revalidatePath("/", "layout");
    return result ?? {};
  } catch (error) {
    if (error instanceof lib.UserError) return { error: error.message };
    throw error;
  }
}

/** Uma ação que marca leitura: depois de responder, guarda em quais planos o dia ficou cumprido. */
async function runReading(work: (userId: string) => Promise<Result | void>): Promise<Result> {
  return run(async (userId) => {
    const result = await work(userId);
    after(() => savePlanDays(getDb(), userId));
    return result;
  });
}

const field = (form: FormData, name: string) => String(form.get(name) ?? "");

const personFrom = (form: FormData): lib.PersonInput => ({
  name: field(form, "name"),
  contact: field(form, "contact"),
  address: field(form, "address"),
  inFamily: form.has("inFamily"),
  familyId: field(form, "familyId"),
  houseId: field(form, "houseId"),
});

/** A foto ou o personagem escolhido em PhotoField. */
async function faceFrom(form: FormData): Promise<Face> {
  const file = form.get("photo");
  if (file instanceof File && file.size > MAX_PHOTO) throw new lib.UserError("Essa foto é grande demais. Tente outra.");
  return {
    photo: file instanceof File ? new Uint8Array(await file.arrayBuffer()) : form.has("noPhoto") ? null : undefined,
    character: field(form, "character") || undefined,
  };
}

export async function addBook(_: Result, form: FormData): Promise<Result> {
  let id = "";
  const result = await run(async (userId) => {
    const [created] = await importBooks(getDb(), userId, [
      {
        title: field(form, "title"),
        author: field(form, "author"),
        isbn: field(form, "isbn"),
        coverUrl: field(form, "coverUrl"),
        copies: Number(field(form, "copies")),
        again: form.has("again"),
      },
    ]);
    id = created!.id;
  });
  if (result.error) return result;
  redirect(`/livro/${id}`);
}

export async function addScannedBooks(books: ImportBook[], fixes: BookFix[] = []): Promise<Result> {
  const result = await run(async (userId) => {
    await importBooks(
      getDb(),
      userId,
      // As capas que não apareceram na conferência são procuradas depois, com os livros já na estante.
      books.map((b) => ({
        title: String(b.title),
        author: String(b.author ?? ""),
        genre: b.genre,
        themes: b.themes,
        coverUrl: b.coverUrl && String(b.coverUrl),
        copies: Number(b.copies),
        again: b.again === true,
      })),
      fixes.map((f) => ({ bookId: String(f.bookId), title: String(f.title), author: String(f.author ?? "") })),
    );
  });
  if (result.error) return result;
  redirect("/");
}

export async function setCopies(_: Result, form: FormData): Promise<Result> {
  return run((userId) => copies(getDb(), userId, field(form, "bookId"), Number(field(form, "copies"))));
}

export async function updateBook(_: Result, form: FormData): Promise<Result> {
  return run((userId) =>
    lib.updateBook(getDb(), userId, field(form, "bookId"), {
      title: field(form, "title"),
      author: field(form, "author"),
      notes: field(form, "notes"),
      genre: field(form, "genre"),
      themes: form.getAll("themes").map(String),
      // O app pode ter achado o ISBN com o formulário já aberto: só vale o que a pessoa mudou.
      ...(field(form, "isbn") !== field(form, "isbnBefore") && { isbn: field(form, "isbn") }),
    }),
  );
}

/** Resposta do dono ao que quem mora com ele mudou. */
export async function undoChange(_: Result, form: FormData): Promise<Result> {
  return run((userId) => houseEdits.answerChange(getDb(), userId, field(form, "bookId"), true));
}

export async function keepChange(_: Result, form: FormData): Promise<Result> {
  return run((userId) => houseEdits.answerChange(getDb(), userId, field(form, "bookId"), false));
}

export async function keepAllChanges(): Promise<Result> {
  return run((userId) => houseEdits.keepAllChanges(getDb(), userId));
}

export async function setPrivacy(_: Result, form: FormData): Promise<Result> {
  return run((userId) => lib.setPrivacy(getDb(), userId, field(form, "bookId"), field(form, "privacy")));
}

export async function deleteBook(_: Result, form: FormData): Promise<Result> {
  const result = await run((userId) => lib.deleteBook(getDb(), userId, field(form, "bookId")));
  if (result.error) return result;
  redirect("/");
}

/** O livro passa para o dono de verdade. */
export async function passBook(_: Result, form: FormData): Promise<Result> {
  let sees = true;
  const result = await run(async (userId) => {
    ({ sees } = await passing.passBook(getDb(), userId, field(form, "bookId"), field(form, "toUserId"), form.has("withMe")));
  });
  if (result.error) return result;
  // A página do livro não abre mais para quem não vê a estante do novo dono.
  if (!sees) redirect("/");
  return result;
}

export async function lendBook(_: Result, form: FormData): Promise<Result> {
  return run((userId) =>
    lib.lendBook(getDb(), userId, field(form, "bookId"), {
      borrower: field(form, "borrower"),
      newPerson: personFrom(form),
      dueOn: field(form, "dueOn"),
    }),
  );
}

export async function returnBook(_: Result, form: FormData): Promise<Result> {
  return run((userId) => lib.returnBook(getDb(), userId, field(form, "bookId")));
}

export async function recallBook(_: Result, form: FormData): Promise<Result> {
  return run((userId) => lending.recallBook(getDb(), userId, field(form, "bookId")));
}

export async function cancelRecall(_: Result, form: FormData): Promise<Result> {
  return run((userId) => lending.cancelRecall(getDb(), userId, field(form, "bookId")));
}

export async function setReturnDays(_: Result, form: FormData): Promise<Result> {
  return run((userId) => lending.setReturnDays(getDb(), userId, Number(field(form, "days"))));
}

export async function joinQueue(_: Result, form: FormData): Promise<Result> {
  return run((userId) => lending.joinQueue(getDb(), userId, field(form, "bookId")));
}

export async function leaveQueue(_: Result, form: FormData): Promise<Result> {
  return run((userId) => lending.leaveQueue(getDb(), userId, field(form, "bookId"), field(form, "userId") || userId));
}

/** Marca ou desmarca um livro que quero ler. */
export async function setWish(book: { title: string; author: string; coverUrl: string | null }, on: boolean): Promise<Result> {
  return run(async (userId) => {
    const saved = await wishes.setWish(getDb(), userId, { title: String(book.title), author: String(book.author), coverUrl: book.coverUrl && String(book.coverUrl) }, Boolean(on));
    if (!saved) return { error: "Quero ler já tem um livro com esse título, de outro autor." };
  });
}

/** "Mais assim" (true), "Não é pra mim" (false) ou desfazer (null). Mais assim devolve alguns parecidos, fora os que já estão na tela. */
export async function markBook(book: { title: string; author: string; genre?: string }, more: boolean | null, shown: string[] = []): Promise<Result & { books?: RowBook[] }> {
  const chosen = { title: String(book.title), author: String(book.author), genre: String(book.genre ?? "") };
  let books: RowBook[] = [];
  const result = await run(async (userId) => {
    await setMark(getDb(), userId, chosen, typeof more === "boolean" ? more : null);
    if (more === true) books = moreLike(await getRowsInput(getDb(), userId), chosen, Array.isArray(shown) ? shown.slice(0, 200).map(String) : []);
  });
  return { ...result, books };
}

/** Link público com a avaliação de quem manda. */
export async function shareBook(bookId: string, withAudio: boolean): Promise<Result> {
  return run(async (userId) => ({ url: `${appUrl()}/r/${await shares.shareBook(getDb(), userId, String(bookId), Boolean(withAudio))}` }));
}

export async function unshareBook(bookId: string): Promise<Result> {
  return run((userId) => shares.unshareBook(getDb(), userId, String(bookId)));
}

export async function addPerson(_: Result, form: FormData): Promise<Result> {
  return run(async (userId) => {
    const face = await faceFrom(form);
    // Antes de gravar: com a foto recusada, a pessoa não fica cadastrada pela metade.
    checkFace(face);
    const id = await lib.addPerson(getDb(), userId, personFrom(form));
    await setPersonFace(getDb(), userId, id, face);
  });
}

export async function updatePerson(_: Result, form: FormData): Promise<Result> {
  return run(async (userId) => {
    const face = await faceFrom(form);
    checkFace(face);
    await lib.updatePerson(getDb(), userId, field(form, "personId"), personFrom(form));
    await setPersonFace(getDb(), userId, field(form, "personId"), face);
  });
}

export async function deletePerson(_: Result, form: FormData): Promise<Result> {
  return run((userId) => lib.deletePerson(getDb(), userId, field(form, "personId")));
}

// ---- Perfil ----

export async function saveProfile(form: FormData): Promise<Result> {
  return run(async (userId) => {
    const saved = await profiles.saveProfile(getDb(), userId, {
      name: field(form, "name"),
      about: field(form, "about"),
      ...(await faceFrom(form)),
    });
    // O nome e a foto também vão no cookie da sessão, que só muda por aqui.
    await getAuth().api.updateUser({ body: saved, headers: await headers() });
  });
}

// ---- Box, coleções e continuações ----

export async function saveBookSet(bookId: string, input: sets.SetInput): Promise<Result> {
  return run((userId) =>
    sets.saveBookSet(getDb(), userId, String(bookId), { name: String(input.name), kind: String(input.kind), bookIds: Array.isArray(input.bookIds) ? input.bookIds.map(String) : [] }),
  );
}

export async function removeBookSet(bookId: string): Promise<Result> {
  return run((userId) => sets.removeBookSet(getDb(), userId, String(bookId)));
}

// ---- Capas ----

export async function setCover(bookId: string, url: string | null): Promise<Result> {
  return run((userId) => lib.setCover(getDb(), userId, String(bookId), url));
}

export async function setCoverPhoto(form: FormData): Promise<Result> {
  return run(async (userId) => {
    const file = form.get("photo");
    if (!(file instanceof File) || file.size > lib.MAX_COVER) throw new lib.UserError("Essa foto não funciona aqui. Tente outra.");
    await lib.setCoverPhoto(getDb(), userId, field(form, "bookId"), new Uint8Array(await file.arrayBuffer()));
  });
}

/** Procura capa e gênero de alguns livros por vez. Retorna quantos ainda faltam. */
export async function findMissingInfo(): Promise<{ left: number }> {
  let left = 0;
  await run(async (userId) => {
    const missing = await lib.booksMissingInfo(getDb(), userId);
    const results = await Promise.allSettled(
      missing.slice(0, 5).map(async (b) => lib.fillInfo(getDb(), userId, b.id, await lookUp(b))),
    );
    // Com o catálogo fora do ar, para por aqui e tenta na próxima visita.
    if (results.every((r) => r.status === "fulfilled")) left = Math.max(0, missing.length - 5);
  });
  return { left };
}

/** Procura o ISBN de alguns livros pela capa. Retorna quantos ainda faltam. */
export async function findIsbns(): Promise<{ left: number }> {
  let left = 0;
  await run(async (userId) => {
    const missing = await lib.booksMissingIsbn(getDb(), userId);
    const results = await Promise.allSettled(missing.slice(0, 4).map((b) => findIsbn(b)));
    for (const r of results) if (r.status === "rejected") console.warn("ISBN pela capa:", r.reason instanceof Error ? r.reason.message : r.reason);
    // Um livro que falhou não para os outros. Quando nenhum dá certo, fica para a próxima visita.
    const done = results.filter((r) => r.status === "fulfilled").length;
    if (done) left = missing.length - done;
  });
  return { left };
}

// ---- Listas ----

export async function createList(_: Result, form: FormData): Promise<Result> {
  let id = "";
  const bookId = field(form, "bookId");
  const result = await run(async (userId) => {
    id = await lists.createList(getDb(), userId, field(form, "name"));
    if (bookId) await lists.setInList(getDb(), userId, id, [bookId], true);
  });
  if (result.error || bookId) return result;
  redirect(`/listas/${id}`);
}

export async function renameList(_: Result, form: FormData): Promise<Result> {
  return run((userId) => lists.renameList(getDb(), userId, field(form, "listId"), field(form, "name")));
}

export async function deleteList(_: Result, form: FormData): Promise<Result> {
  const result = await run((userId) => lists.deleteList(getDb(), userId, field(form, "listId")));
  if (result.error) return result;
  redirect("/listas");
}

export async function addToList(listId: string, bookIds: string[], counts?: boolean): Promise<Result> {
  return run((userId) => listView.addToList(getDb(), userId, String(listId), bookIds.map(String), counts === true));
}

export async function removeFromList(listId: string, ids: string[]): Promise<Result> {
  return run((userId) => listView.removeFromList(getDb(), userId, String(listId), ids.map(String)));
}

export async function setInList(listId: string, bookIds: string[], present: boolean): Promise<Result> {
  return run((userId) => lists.setInList(getDb(), userId, String(listId), bookIds.map(String), Boolean(present)));
}

// ---- Família, amigos e convites ----

const familyPage = (familyId: string | null | undefined) => (familyId ? `/familia?f=${familyId}` : "/familia");

export async function createFamily(_: Result, form: FormData): Promise<Result> {
  let id = "";
  const result = await run(async (userId) => {
    id = await lib.createFamily(getDb(), userId, field(form, "name"));
  });
  if (result.error) return result;
  redirect(familyPage(id));
}

const houseFrom = (form: FormData) => ({ name: field(form, "name"), address: field(form, "address") });

export async function addHouse(_: Result, form: FormData): Promise<Result> {
  return run((userId) => lib.addHouse(getDb(), userId, field(form, "familyId"), houseFrom(form)));
}

/** Pedido de quem não tem convite: morar com a pessoa, ou só entrar na família dela. */
export async function askToJoin(_: Result, form: FormData): Promise<Result> {
  return run((userId) => setup.askToJoin(getDb(), userId, field(form, "personId"), field(form, "where") === "junto"));
}

export async function cancelFamilyRequest(_: Result, form: FormData): Promise<Result> {
  return run((userId) => setup.cancelFamilyRequest(getDb(), userId, field(form, "toId")));
}

export async function acceptFamilyRequest(_: Result, form: FormData): Promise<Result> {
  return run((userId) => setup.answerFamilyRequest(getDb(), userId, field(form, "fromId"), field(form, "familyId")));
}

export async function declineFamilyRequest(_: Result, form: FormData): Promise<Result> {
  return run((userId) => setup.answerFamilyRequest(getDb(), userId, field(form, "fromId"), null));
}

/** Guarda as respostas sobre o jeito de ler. */
export async function saveReader(input: TasteInput): Promise<Result> {
  return run((userId) => saveTaste(getDb(), userId, input));
}

export async function saveLovedBooks(loved: string[]): Promise<Result> {
  return run((userId) => saveLoved(getDb(), userId, loved));
}

export async function saveDuels(picks: string[]): Promise<Result> {
  return run((userId) => savePicks(getDb(), userId, picks));
}

export async function switchBible(_: Result, form: FormData): Promise<Result> {
  return run((userId) => setChristian(getDb(), userId, form.has("on")));
}

/** Liga ou desliga o uso só como catálogo. */
export async function setSolo(_: Result, form: FormData): Promise<Result> {
  const result = await run((userId) => setup.setSolo(getDb(), userId, form.has("solo")));
  if (result.error) return result;
  redirect(safePath(field(form, "next")));
}

export async function setMyHouse(_: Result, form: FormData): Promise<Result> {
  const result = await run(async (userId) => {
    const owner = await lib.setMyHouse(getDb(), userId, field(form, "houseId"), houseFrom(form));
    if (owner) return { info: `Pedido enviado para ${owner}, responsável pela casa. Você muda quando for aceito.` };
  });
  if (result.error || result.info) return result;
  redirect(safePath(field(form, "next")));
}

export async function updateHouse(_: Result, form: FormData): Promise<Result> {
  return run((userId) => lib.updateHouse(getDb(), userId, field(form, "houseId"), houseFrom(form)));
}

export async function removeHouse(_: Result, form: FormData): Promise<Result> {
  return run((userId) => lib.removeHouse(getDb(), userId, field(form, "familyId"), field(form, "houseId")));
}

export async function passHouse(_: Result, form: FormData): Promise<Result> {
  return run((userId) => owners.passHouse(getDb(), userId, field(form, "userId")));
}

export async function removeResident(_: Result, form: FormData): Promise<Result> {
  return run((userId) => owners.removeResident(getDb(), userId, field(form, "userId"), form.has("fromFamilies")));
}

export async function setJointBooks(_: Result, form: FormData): Promise<Result> {
  return run((userId) => owners.setJointBooks(getDb(), userId, form.has("joint")));
}

export async function setHouseOnly(_: Result, form: FormData): Promise<Result> {
  return run((userId) => owners.setHouseOnly(getDb(), userId, field(form, "bookId"), form.has("houseOnly")));
}

export async function acceptHouseRequest(_: Result, form: FormData): Promise<Result> {
  return run((userId) => owners.answerHouseRequest(getDb(), userId, field(form, "fromId"), true));
}

export async function declineHouseRequest(_: Result, form: FormData): Promise<Result> {
  return run((userId) => owners.answerHouseRequest(getDb(), userId, field(form, "fromId"), false));
}

export async function cancelHouseRequest(): Promise<Result> {
  return run((userId) => owners.cancelHouseRequest(getDb(), userId));
}

export async function joinHouses(_: Result, form: FormData): Promise<Result> {
  return run(async (userId) => {
    const asked = await lib.joinHouses(getDb(), userId, {
      houseId: field(form, "houseId"),
      otherId: field(form, "otherId"),
      name: field(form, "name"),
    });
    if (asked.length) return { info: `Pedido enviado para ${asked.join(" e ")}. As casas se juntam quando aceitarem.` };
  });
}

export async function inviteHouse(familyId: string, houseId: string): Promise<Result> {
  return run((userId) => lib.inviteHouse(getDb(), userId, String(familyId), String(houseId)));
}

export async function inviteToFamily(familyId: string, toUserId: string): Promise<Result> {
  return run((userId) => lib.inviteToFamily(getDb(), userId, String(familyId), String(toUserId)));
}

export async function inviteToHouse(toUserId: string): Promise<Result> {
  return run((userId) => lib.inviteToHouse(getDb(), userId, String(toUserId)));
}

/** Quem ficou em duas famílias compara as duas logo em seguida. */
const comparePage = (both: { from: string; to: string } | null) =>
  both ? `/familia/juntar?para=${both.to}&de=${both.from}` : "/familia";

export async function acceptHouseInvite(_: Result, form: FormData): Promise<Result> {
  let both: { from: string; to: string } | null = null;
  const result = await run(async (userId) => {
    both = await lib.answerHouseInvite(getDb(), userId, field(form, "houseId"), true, form.has("merge"));
  });
  if (result.error) return result;
  redirect(comparePage(both));
}

export async function declineHouseInvite(_: Result, form: FormData): Promise<Result> {
  return run((userId) => lib.answerHouseInvite(getDb(), userId, field(form, "houseId"), false).then(() => {}));
}

export async function cancelHouseInvite(_: Result, form: FormData): Promise<Result> {
  return run((userId) => lib.cancelHouseInvite(getDb(), userId, field(form, "toId")));
}

export async function askFriend(toUserId: string): Promise<Result> {
  return run((userId) => lib.askFriend(getDb(), userId, String(toUserId)));
}

export async function acceptFriend(_: Result, form: FormData): Promise<Result> {
  return run(async (userId) => {
    if (!(await lib.answerFriend(getDb(), userId, field(form, "fromId"), true)))
      throw new lib.UserError("Este pedido foi cancelado.");
  });
}

export async function declineFriend(_: Result, form: FormData): Promise<Result> {
  return run(async (userId) => void (await lib.answerFriend(getDb(), userId, field(form, "fromId"), false)));
}

export async function cancelFriendRequest(_: Result, form: FormData): Promise<Result> {
  return run((userId) => lib.cancelFriendRequest(getDb(), userId, field(form, "toId")));
}

export async function cancelFamilyInvite(_: Result, form: FormData): Promise<Result> {
  return run((userId) => lib.cancelFamilyInvite(getDb(), userId, field(form, "inviteId")));
}

export async function acceptFamilyInvite(_: Result, form: FormData): Promise<Result> {
  let id: string | undefined;
  const result = await run(async (userId) => {
    id = await lib.answerFamilyInvite(getDb(), userId, field(form, "inviteId"), true, !form.has("withoutBooks"));
  });
  if (result.error) return result;
  redirect(familyPage(id));
}

export async function declineFamilyInvite(_: Result, form: FormData): Promise<Result> {
  return run(async (userId) => void (await lib.answerFamilyInvite(getDb(), userId, field(form, "inviteId"), false)));
}

export async function renameFamily(_: Result, form: FormData): Promise<Result> {
  return run((userId) => lib.renameFamily(getDb(), userId, field(form, "familyId"), field(form, "name"), field(form, "city")));
}

export async function leaveFamily(_: Result, form: FormData): Promise<Result> {
  const result = await run((userId) => lib.leaveFamily(getDb(), userId, field(form, "familyId")));
  if (result.error) return result;
  redirect("/familia");
}

export async function setAdmin(_: Result, form: FormData): Promise<Result> {
  return run((userId) => roles.setAdmin(getDb(), userId, field(form, "familyId"), field(form, "userId"), form.has("admin")));
}

export async function passFamily(_: Result, form: FormData): Promise<Result> {
  return run((userId) => roles.passFamily(getDb(), userId, field(form, "familyId"), field(form, "userId")));
}

export async function removeMember(_: Result, form: FormData): Promise<Result> {
  return run((userId) => roles.removeMember(getDb(), userId, field(form, "familyId"), field(form, "userId")));
}

export async function deleteFamily(_: Result, form: FormData): Promise<Result> {
  const result = await run((userId) => roles.deleteFamily(getDb(), userId, field(form, "familyId")));
  if (result.error) return result;
  redirect("/familia");
}

export async function setSharesBooks(_: Result, form: FormData): Promise<Result> {
  return run((userId) => roles.setSharesBooks(getDb(), userId, field(form, "familyId"), form.has("shares")));
}

// ---- Dados de teste ----

export async function startDemo(): Promise<Result> {
  const result = await run((userId) => createDemo(getDb(), userId));
  if (result.error) return result;
  redirect("/familia");
}

export async function endDemo(): Promise<Result> {
  return run((userId) => deleteDemo(getDb(), userId));
}

export async function removeFriend(_: Result, form: FormData): Promise<Result> {
  return run((userId) => lib.removeFriend(getDb(), userId, field(form, "friendId")));
}

export async function createInvite(kind: lib.InviteKind, familyId?: string): Promise<Result> {
  return run(async (userId) => ({
    url: `${appUrl()}/convite/${await lib.createInvite(getDb(), userId, kind === "familia" || kind === "casa" ? kind : "amigo", familyId && String(familyId))}`,
  }));
}

export async function acceptInvite(_: Result, form: FormData): Promise<Result> {
  let id: string | null = null;
  const result = await run(async (userId) => {
    id = await lib.acceptInvite(getDb(), userId, field(form, "code"), {
      house: form.has("name") ? houseFrom(form) : undefined,
      sharesBooks: !form.has("withoutBooks"),
    });
  });
  if (result.error) return result;
  redirect(id ? familyPage(id) : "/amigos");
}

/** Entra na casa de quem mandou o link, e nas famílias dela. */
export async function acceptHouseLink(_: Result, form: FormData): Promise<Result> {
  let both: { from: string; to: string } | null = null;
  const result = await run(async (userId) => {
    both = await lib.acceptHouseLink(getDb(), userId, field(form, "code"), form.has("merge"));
    if (form.get("me")) await claimPerson(getDb(), await requireUser(), field(form, "me"));
  });
  if (result.error) return result;
  redirect(comparePage(both));
}

/** Abre a comparação de quem recebeu um link e já tem família. */
export async function compareInvite(_: Result, form: FormData): Promise<Result> {
  let id = "";
  const result = await run(async (userId) => {
    id = await lib.claimInvite(getDb(), userId, field(form, "code"));
  });
  if (result.error) return result;
  redirect(`/familia/juntar?convite=${id}`);
}

/** Junta uma família minha com outra em que estou ou que me convidou. */
export async function mergeFamilies(target: MergeTarget, input: MergeInput): Promise<Result> {
  const text = (value: unknown) => (typeof value === "string" ? value : "");
  const pairs = (value: unknown) =>
    Object.fromEntries(Object.entries(value && typeof value === "object" ? value : {}).map(([k, v]) => [k, text(v)]));
  let id = "";
  const result = await run(async (userId) => {
    id = await merge(
      getDb(),
      userId,
      "inviteId" in target ? { inviteId: text(target.inviteId) } : { familyId: text(target.familyId) },
      {
        fromId: text(input.fromId),
        name: text(input.name),
        houses: pairs(input.houses),
        people: pairs(input.people),
        me: text(input.me),
        books: Array.isArray(input.books) ? input.books.map(text) : [],
      },
    );
  });
  if (result.error) return result;
  redirect(familyPage(id));
}

// ---- Leitura e avaliações ----

export async function startReading(_: Result, form: FormData): Promise<Result> {
  return run((userId) => reads.startReading(getDb(), userId, field(form, "bookId")));
}

/** Começa a ler vários de uma vez. */
export async function startMany(bookIds: string[]): Promise<Result> {
  return run((userId) => reads.startMany(getDb(), userId, bookIds.map(String)));
}

export async function stopReading(_: Result, form: FormData): Promise<Result> {
  return run((userId) => reads.stopReading(getDb(), userId, field(form, "bookId")));
}

export async function finishReading(_: Result, form: FormData): Promise<Result> {
  const bookId = field(form, "bookId");
  const result = await runReading((userId) => finishBook(getDb(), userId, bookId));
  if (result.error) return result;
  redirect(`/livro/${bookId}/fim`);
}

/** "Já tinha lido", na página do livro: sem festa nem pontos. A pessoa diz se entra nas métricas. */
export async function markRead(_: Result, form: FormData): Promise<Result> {
  return run((userId) => reads.setRead(getDb(), userId, [field(form, "bookId")], [], field(form, "counts") === "sim"));
}

/** Muda de ideia sobre a leitura entrar nas métricas. */
export async function setCounts(_: Result, form: FormData): Promise<Result> {
  const counts = field(form, "counts") === "sim";
  return run(async (userId) => {
    await reads.setCounts(getDb(), userId, field(form, "bookId"), counts);
    if (!counts) await clearing.dropLostBadges(getDb(), userId);
  });
}

/** Marca vários como lidos de uma vez, e desmarca os que saíram. */
export async function setRead(read: string[], unread: string[]): Promise<Result> {
  return run((userId) => reads.setRead(getDb(), userId, read.map(String), unread.map(String)));
}

/** O que a pessoa leu em um ano, para a retrospectiva. */
export async function saveYear(year: number, picked: string[]): Promise<Result> {
  return run((userId) => retro.saveYear(getDb(), userId, Number(year), picked.map(String)));
}

export async function saveReview(form: FormData): Promise<Result> {
  const bookId = field(form, "bookId");
  const result = await run(async (userId) => {
    const file = form.get("audio");
    let [answers, questions]: unknown[] = [];
    try {
      answers = JSON.parse(field(form, "answers"));
      questions = JSON.parse(field(form, "questions") || "[]");
    } catch {
      // Sem respostas legíveis, vale a mesma regra de quem não respondeu.
    }
    await reads.saveReview(getDb(), userId, bookId, {
      answers,
      questions,
      score: field(form, "score") ? Number(field(form, "score")) : null,
      comment: field(form, "comment"),
      audio: file instanceof File && file.size > 0 ? await reads.readAudio(file) : form.has("dropAudio") ? null : undefined,
    });
  });
  if (result.error) return result;
  redirect(`/livro/${bookId}/resenhas`);
}

export async function deleteReview(_: Result, form: FormData): Promise<Result> {
  return run((userId) => reads.deleteReview(getDb(), userId, field(form, "bookId")));
}

/** O link de senha nova, só para quem cuida do app. */
export async function createResetLink(targetId: string): Promise<Result> {
  return run(async (userId) => {
    if (!(await isAdmin(getDb(), userId))) throw new lib.UserError("Só quem cuida do app cria este link.");
    return { url: `${appUrl()}/senha?codigo=${await createResetToken(getDb(), String(targetId))}` };
  });
}

// ---- Limpar o histórico ----

export async function clearHistory(_: Result, form: FormData): Promise<Result> {
  return run(async (userId) => {
    // O navegador manda a quebra de linha de um formulário como \r\n.
    const ids = field(form, "ids").split(/\r?\n/).filter(Boolean);
    const done = await clearing.clearHistory(getDb(), userId, { ids, onlyToday: field(form, "when") !== "tudo" });
    return { info: `Pronto, ${done === 1 ? "1 item apagado" : `${done.toLocaleString("pt-BR")} itens apagados`}. Os livros continuam na estante.` };
  });
}

/** Só faz a conta do que se perde, sem apagar nada. */
export async function previewClear(ids: string[], onlyToday: boolean) {
  const { id } = await requireUser();
  return clearing.previewClear(getDb(), id, { ids: ids.map(String), onlyToday: Boolean(onlyToday) });
}

// ---- Planos de leitura e Bíblia ----

export async function markChapters(book: string, chapters: number[], mark: bibleReads.ChapterMark): Promise<Result> {
  return runReading((userId) => bibleReads.markChapters(getDb(), userId, String(book), chapters.map(Number), mark));
}

export async function markPassage(slices: Slice[], done: boolean): Promise<Result> {
  return runReading((userId) =>
    bibleReads.markPassage(getDb(), userId, slices.map((s) => ({ book: String(s.book), chapter: Number(s.chapter), from: Number(s.from), to: Number(s.to), end: Boolean(s.end) })), Boolean(done)),
  );
}

export async function markPassages(passages: { book: string; chapters: number[] }[], mark: "hoje" | "desfazer"): Promise<Result> {
  return runReading((userId) => bibleReads.markPassages(getDb(), userId, passages.map((p) => ({ book: String(p.book), chapters: p.chapters.map(Number) })), mark === "desfazer" ? "desfazer" : "hoje"));
}

export async function setBibleBooks(read: string[], unread: string[]): Promise<Result> {
  return runReading((userId) => bibleReads.setBibleBooks(getDb(), userId, read.map(String), unread.map(String)));
}

/** O roteiro de um plano pronto, antes de criar. */
export async function previewReady(id: string, dates: { startsOn: string; endsOn: string; weekdays: number[]; again: boolean }): Promise<RouteStop[]> {
  const user = await requireUser();
  const ready = CHOICES.find((p) => p.id === id);
  const [startsOn, endsOn] = [String(dates.startsOn), String(dates.endsOn)];
  const weekdays = [...new Set(dates.weekdays.map(Number))].filter((d) => Number.isInteger(d) && d >= 0 && d <= 6);
  if (!ready || !isDay(startsOn) || !isDay(endsOn) || !weekdays.length || daysBetween(startsOn, endsOn) < 0 || daysBetween(startsOn, endsOn) > plans.LONGEST) return [];
  return readyRoute(ready.id, { startsOn, endsOn, weekdays, again: Boolean(dates.again) }, await bibleReads.getBibleReads(getDb(), user.id));
}

export async function createPlan(settings: plans.PlanSettings, books: plans.PlanChoice[], keepOrder = false): Promise<Result> {
  let id = "";
  const result = await run(async (userId) => {
    id = await plans.createRoadmap(getDb(), userId, settings, books, Boolean(keepOrder));
  });
  if (result.error) return result;
  redirect(`/planos/${id}`);
}

export async function updatePlan(id: string, settings: plans.PlanSettings): Promise<Result> {
  const result = await run((userId) => plans.updateRoadmap(getDb(), userId, id, settings));
  if (result.error) return result;
  redirect(`/planos/${id}`);
}

/** O plano que ia começar outro dia começa hoje. */
export async function startPlanNow(_: Result, form: FormData): Promise<Result> {
  return run((userId) => plans.startRoadmapNow(getDb(), userId, field(form, "id")));
}

export async function deletePlan(_: Result, form: FormData): Promise<Result> {
  const result = await run(async (userId) => {
    await plans.deleteRoadmap(getDb(), userId, field(form, "id"));
  });
  if (result.error) return result;
  redirect("/planos");
}

export async function addPlanBooks(id: string, books: plans.PlanChoice[]): Promise<Result> {
  return run((userId) => plans.addPlanBooks(getDb(), userId, id, books));
}

export async function removePlanBook(_: Result, form: FormData): Promise<Result> {
  return run((userId) => plans.removePlanBook(getDb(), userId, field(form, "itemId")));
}

export async function orderPlanBooks(id: string, itemIds: string[]): Promise<Result> {
  return run((userId) => plans.orderPlanBooks(getDb(), userId, id, itemIds.map(String)));
}

export async function balancePlan(_: Result, form: FormData): Promise<Result> {
  return run((userId) => plans.balancePlan(getDb(), userId, field(form, "id")));
}

export async function shufflePlan(id: string): Promise<Result> {
  return run((userId) => plans.shufflePlan(getDb(), userId, String(id)));
}

export async function sharePlan(id: string): Promise<Result> {
  return run(async (userId) => ({ url: `${appUrl()}/plano/${await plans.sharePlan(getDb(), userId, String(id))}` }));
}

export async function unsharePlan(id: string): Promise<Result> {
  return run(async (userId) => {
    await plans.unsharePlan(getDb(), userId, String(id));
  });
}

export async function copyPlan(_: Result, form: FormData): Promise<Result> {
  let id = "";
  const result = await run(async (userId) => {
    id = await planLink.copyFromLink(getDb(), userId, field(form, "code"), field(form, "startsOn"));
  });
  if (result.error) return result;
  redirect(`/planos/${id}`);
}

/** A Bíblia toda, pelo link que qualquer pessoa pode mandar. */
export async function startOpenPlan(_: Result, form: FormData): Promise<Result> {
  let id = "";
  const result = await run(async (userId) => {
    id = await planLink.startOpenPlan(getDb(), userId, field(form, "code"), Number(field(form, "days")));
  });
  if (result.error) return result;
  redirect(`/planos/${id}`);
}

export async function setPlanPages(_: Result, form: FormData): Promise<Result> {
  return run((userId) => plans.setPlanPages(getDb(), userId, field(form, "itemId"), Number(field(form, "pages"))));
}

export async function setPlanPage(_: Result, form: FormData): Promise<Result> {
  return runReading((userId) => plans.setPlanPage(getDb(), userId, field(form, "itemId"), Number(field(form, "page") || NaN)));
}

export async function finishPlanBook(_: Result, form: FormData): Promise<Result> {
  let bookId: string | null = null;
  const result = await runReading(async (userId) => {
    bookId = await plans.finishPlanBook(getDb(), userId, field(form, "itemId"));
  });
  if (result.error || !bookId) return result;
  redirect(`/livro/${bookId}/fim`);
}

export async function reopenPlanBook(_: Result, form: FormData): Promise<Result> {
  return runReading((userId) => plans.reopenPlanBook(getDb(), userId, field(form, "itemId")));
}

/** Procura mais algumas páginas. A tela chama de novo enquanto faltar. */
export async function findPlanPages(id: string): Promise<{ left: number }> {
  const user = await requireUser();
  const { left } = await plans.findPlanPages(getDb(), user.id, id);
  revalidatePath(`/planos/${id}`);
  return { left };
}

export async function saveEssay(_: Result, form: FormData): Promise<Result> {
  const bookId = field(form, "bookId");
  let author = "";
  const result = await run(async (userId) => {
    author = userId;
    await essays.saveEssay(getDb(), userId, bookId, { title: field(form, "title"), body: field(form, "body") });
  });
  if (result.error) return result;
  redirect(`/livro/${bookId}/resenhas/${encodeURIComponent(author)}`);
}

export async function deleteEssay(_: Result, form: FormData): Promise<Result> {
  const bookId = field(form, "bookId");
  const result = await run((userId) => essays.deleteEssay(getDb(), userId, bookId));
  if (result.error) return result;
  redirect(`/livro/${bookId}/resenhas`);
}

// ---- Badges que a pessoa marca ----

export async function markTodo(_: Result, form: FormData): Promise<Result> {
  return run(async (userId) => {
    const xp = await todoMarks.markTodo(getDb(), userId, field(form, "badge"), field(form, "note"));
    return { info: xp ? `Feita! +${xp} XP.` : "Feita! Mais um passo para o próximo nível." };
  });
}

export async function saveTodoNote(_: Result, form: FormData): Promise<Result> {
  return run((userId) => todoMarks.saveTodoNote(getDb(), userId, field(form, "badge"), field(form, "note"), Number(field(form, "year"))));
}

export async function unmarkTodo(_: Result, form: FormData): Promise<Result> {
  return run((userId) => todoMarks.unmarkTodo(getDb(), userId, field(form, "badge"), Number(field(form, "year"))));
}

// ---- Check-ins e disputas de leitura ----

export type CheckinResult = Result & { streak?: number; badges?: Won[]; points?: number; levelUp?: number; goalMet?: boolean };

export async function saveCheckin(input: checkins.CheckinInput): Promise<CheckinResult> {
  let saved: CheckinResult = {};
  const result = await run(async (userId) => {
    saved = await checkins.saveCheckin(getDb(), userId, {
      id: String(input.id),
      bookId: String(input.bookId),
      minutes: Number(input.minutes),
      pages: Number(input.pages),
      chapters: Number(input.chapters),
      blocks: Number(input.blocks),
      note: String(input.note),
      yesterday: input.yesterday === true,
    });
  });
  return { ...result, ...saved };
}

export type PaceResult = Result & { saved?: boolean; streak?: number; badges?: Won[] };

export async function savePace(input: pace.PaceInput): Promise<PaceResult> {
  let saved: PaceResult = {};
  const result = await run(async (userId) => {
    const { checkin } = await pace.savePace(getDb(), userId, {
      id: String(input.id),
      bookId: String(input.bookId),
      seconds: Number(input.seconds),
      pages: Number(input.pages),
      bookPages: Number(input.bookPages),
      checkin: input.checkin === true,
    });
    saved = { saved: true, streak: checkin?.streak, badges: checkin?.badges };
  });
  return { ...result, ...saved };
}

export async function setBookPages(_: Result, form: FormData): Promise<Result> {
  return run((userId) => pace.setBookPages(getDb(), userId, field(form, "bookId"), Number(field(form, "pages"))));
}

export async function deleteCheckin(_: Result, form: FormData): Promise<Result> {
  return run((userId) => checkins.deleteCheckin(getDb(), userId, field(form, "id")));
}

const challengeFrom = (form: FormData): checkins.ChallengeInput => ({
  name: field(form, "name"),
  rules: Object.fromEntries(form.getAll("rule").map((id) => [String(id), readPoints(field(form, `points-${id}`))])),
  startsOn: field(form, "startsOn"),
  endsOn: field(form, "endsOn"),
  people: form.getAll("people").map(String),
});

export async function createChallenge(_: Result, form: FormData): Promise<Result> {
  let id = "";
  const result = await run(async (userId) => {
    id = await checkins.createChallenge(getDb(), userId, challengeFrom(form));
  });
  if (result.error) return result;
  redirect(`/leitura/desafio/${id}`);
}

export async function updateChallenge(_: Result, form: FormData): Promise<Result> {
  return run((userId) => checkins.updateChallenge(getDb(), userId, field(form, "challengeId"), challengeFrom(form)));
}

export async function deleteChallenge(_: Result, form: FormData): Promise<Result> {
  const result = await run((userId) => checkins.deleteChallenge(getDb(), userId, field(form, "challengeId")));
  if (result.error) return result;
  redirect("/leitura");
}

export async function leaveChallenge(_: Result, form: FormData): Promise<Result> {
  const result = await run((userId) => checkins.leaveChallenge(getDb(), userId, field(form, "challengeId")));
  if (result.error) return result;
  redirect("/leitura");
}

export async function acceptChallenge(_: Result, form: FormData): Promise<Result> {
  return run((userId) => checkins.answerChallenge(getDb(), userId, field(form, "challengeId"), true));
}

export async function declineChallenge(_: Result, form: FormData): Promise<Result> {
  return run((userId) => checkins.answerChallenge(getDb(), userId, field(form, "challengeId"), false));
}

export async function saveGoal(_: Result, form: FormData): Promise<Result> {
  return run((userId) =>
    goals.saveGoal(getDb(), userId, field(form, "bookId"), {
      unit: field(form, "unit"),
      perDay: Number(field(form, "perDay")),
      chapters: Number(field(form, "chapters")),
      names: field(form, "names"),
      done: Number(field(form, "done")),
    }),
  );
}

export async function removeGoal(_: Result, form: FormData): Promise<Result> {
  return run((userId) => goals.removeGoal(getDb(), userId, field(form, "bookId")));
}

/** Responde ao quiz e conta quais badges vieram com ele. */
export async function answerQuiz(bookId: string, answers: number[], chapter: number): Promise<Result & { badges?: Won[] }> {
  let badges: Won[] = [];
  const result = await run(async (userId) => {
    const before = await checkins.getProgress(getDb(), userId);
    await quizzes.answerQuiz(getDb(), userId, String(bookId), Array.isArray(answers) ? answers.map(Number) : [], Number(chapter));
    badges = newBadges(before.badges, (await checkins.getProgress(getDb(), userId)).badges);
  });
  return { ...result, badges };
}

export async function voidQuestion(_: Result, form: FormData): Promise<Result> {
  return run((userId) => quizzes.voidQuestion(getDb(), userId, field(form, "bookId"), Number(field(form, "question")), Number(field(form, "chapter"))));
}

export async function writeQuiz(bookId: string, questions: unknown, chapter: number): Promise<Result> {
  return run((userId) => quizzes.writeQuiz(getDb(), userId, String(bookId), questions, Number(chapter)));
}

export async function removeQuiz(_: Result, form: FormData): Promise<Result> {
  return run((userId) => quizzes.removeQuiz(getDb(), userId, field(form, "bookId"), Number(field(form, "chapter"))));
}
