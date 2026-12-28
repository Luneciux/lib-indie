"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getDb } from "@/db";
import { appUrl } from "@/lib/auth";
import { lookUp } from "@/lib/book-search";
import * as lib from "@/lib/library";
import * as lists from "@/lib/lists";
import { safePath } from "@/lib/safe-path";
import { requireUser } from "@/lib/session";

export type Result = { error?: string; url?: string };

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

const field = (form: FormData, name: string) => String(form.get(name) ?? "");

const personFrom = (form: FormData): lib.PersonInput => ({
  name: field(form, "name"),
  contact: field(form, "contact"),
  address: field(form, "address"),
  inFamily: form.has("inFamily"),
  familyId: field(form, "familyId"),
  houseId: field(form, "houseId"),
});

export async function addBook(_: Result, form: FormData): Promise<Result> {
  let id = "";
  const result = await run(async (userId) => {
    const [created] = await lib.addBooks(getDb(), userId, [
      {
        title: field(form, "title"),
        author: field(form, "author"),
        isbn: field(form, "isbn"),
        coverUrl: field(form, "coverUrl"),
      },
    ]);
    id = created!.id;
  });
  if (result.error) return result;
  redirect(`/livro/${id}`);
}

export async function addScannedBooks(books: lib.NewBook[]): Promise<Result> {
  const result = await run(async (userId) => {
    await lib.addBooks(
      getDb(),
      userId,
      // As capas que não apareceram na conferência são procuradas depois, com os livros já na estante.
      books.map((b) => ({
        title: String(b.title),
        author: String(b.author ?? ""),
        genre: b.genre,
        themes: b.themes,
        coverUrl: b.coverUrl && String(b.coverUrl),
      })),
    );
  });
  if (result.error) return result;
  redirect("/");
}

export async function updateBook(_: Result, form: FormData): Promise<Result> {
  return run((userId) =>
    lib.updateBook(getDb(), userId, field(form, "bookId"), {
      title: field(form, "title"),
      author: field(form, "author"),
      notes: field(form, "notes"),
      genre: field(form, "genre"),
      themes: form.getAll("themes").map(String),
    }),
  );
}

export async function setPrivacy(_: Result, form: FormData): Promise<Result> {
  return run((userId) => lib.setPrivacy(getDb(), userId, field(form, "bookId"), field(form, "privacy")));
}

export async function deleteBook(_: Result, form: FormData): Promise<Result> {
  const result = await run((userId) => lib.deleteBook(getDb(), userId, field(form, "bookId")));
  if (result.error) return result;
  redirect("/");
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

export async function addPerson(_: Result, form: FormData): Promise<Result> {
  return run((userId) => lib.addPerson(getDb(), userId, personFrom(form)));
}

export async function updatePerson(_: Result, form: FormData): Promise<Result> {
  return run((userId) => lib.updatePerson(getDb(), userId, field(form, "personId"), personFrom(form)));
}

export async function deletePerson(_: Result, form: FormData): Promise<Result> {
  return run((userId) => lib.deletePerson(getDb(), userId, field(form, "personId")));
}

// ---- Capas ----

export async function setCover(bookId: string, url: string | null): Promise<Result> {
  return run((userId) => lib.setCover(getDb(), userId, String(bookId), url));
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

export async function setMyHouse(_: Result, form: FormData): Promise<Result> {
  const result = await run((userId) => lib.setMyHouse(getDb(), userId, field(form, "houseId"), houseFrom(form)));
  if (result.error) return result;
  redirect(safePath(field(form, "next")));
}

export async function updateHouse(_: Result, form: FormData): Promise<Result> {
  return run((userId) => lib.updateHouse(getDb(), userId, field(form, "houseId"), houseFrom(form)));
}

export async function removeHouse(_: Result, form: FormData): Promise<Result> {
  return run((userId) => lib.removeHouse(getDb(), userId, field(form, "familyId"), field(form, "houseId")));
}

export async function inviteToFamily(familyId: string, toUserId: string): Promise<Result> {
  return run((userId) => lib.inviteToFamily(getDb(), userId, String(familyId), String(toUserId)));
}

export async function inviteToHouse(toUserId: string): Promise<Result> {
  return run((userId) => lib.inviteToHouse(getDb(), userId, String(toUserId)));
}

export async function acceptHouseInvite(_: Result, form: FormData): Promise<Result> {
  const result = await run((userId) => lib.answerHouseInvite(getDb(), userId, field(form, "houseId"), true));
  if (result.error) return result;
  redirect("/familia");
}

export async function declineHouseInvite(_: Result, form: FormData): Promise<Result> {
  return run((userId) => lib.answerHouseInvite(getDb(), userId, field(form, "houseId"), false));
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
    id = await lib.answerFamilyInvite(getDb(), userId, field(form, "inviteId"), true);
  });
  if (result.error) return result;
  redirect(familyPage(id));
}

export async function declineFamilyInvite(_: Result, form: FormData): Promise<Result> {
  return run(async (userId) => void (await lib.answerFamilyInvite(getDb(), userId, field(form, "inviteId"), false)));
}

export async function renameFamily(_: Result, form: FormData): Promise<Result> {
  return run((userId) => lib.renameFamily(getDb(), userId, field(form, "familyId"), field(form, "name")));
}

export async function leaveFamily(_: Result, form: FormData): Promise<Result> {
  const result = await run((userId) => lib.leaveFamily(getDb(), userId, field(form, "familyId")));
  if (result.error) return result;
  redirect("/familia");
}

export async function removeFriend(_: Result, form: FormData): Promise<Result> {
  return run((userId) => lib.removeFriend(getDb(), userId, field(form, "friendId")));
}

export async function createInvite(kind: "amigo" | "familia", familyId?: string): Promise<Result> {
  return run(async (userId) => ({
    url: `${appUrl()}/convite/${await lib.createInvite(getDb(), userId, kind === "familia" ? "familia" : "amigo", familyId && String(familyId))}`,
  }));
}

export async function acceptInvite(_: Result, form: FormData): Promise<Result> {
  let id: string | null = null;
  const result = await run(async (userId) => {
    id = await lib.acceptInvite(getDb(), userId, field(form, "code"));
  });
  if (result.error) return result;
  redirect(familyPage(id));
}
