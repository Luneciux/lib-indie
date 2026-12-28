"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getDb } from "@/db";
import { appUrl } from "@/lib/auth";
import * as lib from "@/lib/library";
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
      books.map((b) => ({ title: String(b.title), author: String(b.author ?? ""), isbn: b.isbn, coverUrl: b.coverUrl })),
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
    }),
  );
}

export async function deleteBook(_: Result, form: FormData): Promise<Result> {
  const result = await run((userId) => lib.deleteBook(getDb(), userId, field(form, "bookId")));
  if (result.error) return result;
  redirect("/");
}

export async function lendBook(_: Result, form: FormData): Promise<Result> {
  return run((userId) =>
    lib.lendBook(getDb(), userId, field(form, "bookId"), {
      borrowerId: field(form, "borrowerId"),
      borrowerName: field(form, "borrowerName"),
      contact: field(form, "contact"),
      address: field(form, "address"),
      dueOn: field(form, "dueOn"),
    }),
  );
}

export async function returnBook(_: Result, form: FormData): Promise<Result> {
  return run((userId) => lib.returnBook(getDb(), userId, field(form, "bookId")));
}

export async function createFamily(_: Result, form: FormData): Promise<Result> {
  return run((userId) => lib.createFamily(getDb(), userId, field(form, "name")));
}

export async function leaveFamily(_: Result, _form: FormData): Promise<Result> {
  return run((userId) => lib.leaveFamily(getDb(), userId));
}

export async function removeFriend(_: Result, form: FormData): Promise<Result> {
  return run((userId) => lib.removeFriend(getDb(), userId, field(form, "friendId")));
}

export async function createInvite(kind: "amigo" | "familia"): Promise<Result> {
  return run(async (userId) => ({
    url: `${appUrl()}/convite/${await lib.createInvite(getDb(), userId, kind === "familia" ? "familia" : "amigo")}`,
  }));
}

export async function acceptInvite(_: Result, form: FormData): Promise<Result> {
  const result = await run((userId) => lib.acceptInvite(getDb(), userId, field(form, "code")));
  if (result.error) return result;
  redirect("/pessoas");
}
