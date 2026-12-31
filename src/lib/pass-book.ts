import { and, eq, isNull } from "drizzle-orm";
import { cache } from "react";
import type { Db } from "@/db";
import { book, bookChange, bookQueue, bookSetItem, loan, user } from "@/db/schema";
import { dropEmptySets } from "./book-sets";
import { getBook, getFriends, getHousehold, UserError } from "./library";

// O livro está na minha estante, mas é de outra pessoa: passa a ser dela na hora, com empréstimos, listas e leituras.
// Quem recebe tem um aviso e pode dizer que o livro não é dela, e aí ele volta (answerChange em house-edits.ts).

/** Quem pode receber um livro meu: a família, quem mora comigo e os amigos. */
export const getNewOwners = cache(async (db: Db, userId: string) => {
  const [{ members, families }, friends] = await Promise.all([getHousehold(db, userId), getFriends(db, userId)]);
  const home = members.find((m) => m.id === userId)?.houseId;
  const relatives = members
    .filter((m) => m.id !== userId)
    .map(({ id, name, image, houseId }) => {
      const housemate = Boolean(home) && houseId === home;
      return {
        id, name, image, housemate,
        note: housemate ? "Mora com você" : "Da sua família",
        /** Se eu continuo vendo o livro na estante depois de passar. */
        sees: housemate || families.some((f) => f.members.some((m) => m.id === id && m.sharesBooks)),
      };
    });
  const outside = friends
    .filter((f) => !members.some((m) => m.id === f.id))
    .map(({ id, name, image }) => ({ id, name, image, housemate: false, note: "Amizade no app", sees: false }));
  return [...relatives, ...outside];
});
export type NewOwner = Awaited<ReturnType<typeof getNewOwners>>[number];

/** withMe: o livro é da outra pessoa, mas ainda está comigo, e fica como emprestado para mim. */
export async function passBook(db: Db, userId: string, bookId: string, toUserId: string, withMe: boolean) {
  const target = await getBook(db, userId, bookId);
  if (!target || target.ownerId !== userId) throw new UserError("Só quem adicionou o livro pode passar para outra pessoa.");
  if (target.privacy === "escondido") throw new UserError("Este livro está escondido. Mude em Quem pode ver antes de passar.");
  if (target.owners.includes(toUserId)) throw new UserError("Este livro já é dessa pessoa.");
  const to = (await getNewOwners(db, userId)).find((p) => p.id === toUserId);
  if (!to) throw new UserError("Escolha alguém da sua família ou um amigo.");

  await db.transaction(async (tx) => {
    const houseOnly = target.houseOnly && to.housemate;
    const moved = await tx
      .update(book)
      .set({ ownerId: to.id, houseOnly })
      .where(and(eq(book.id, bookId), eq(book.ownerId, userId), isNull(book.removedAt)))
      .returning({ id: book.id });
    if (!moved.length) throw new UserError("Este livro mudou. Recarregue a página.");

    // Se estava com quem é o dono de verdade, já está em casa. Com outra pessoa, continua com ela.
    await tx.update(loan).set({ returnedAt: new Date() }).where(and(eq(loan.bookId, bookId), eq(loan.borrowerId, to.id), isNull(loan.returnedAt)));
    if (withMe && !target.loan && !to.housemate) {
      const [me] = await tx.select({ name: user.name }).from(user).where(eq(user.id, userId));
      await tx.insert(loan).values({ bookId, borrowerId: userId, borrowerName: me!.name }).onConflictDoNothing();
      await tx.delete(bookQueue).where(and(eq(bookQueue.bookId, bookId), eq(bookQueue.userId, userId)));
    }
    await tx.delete(bookQueue).where(and(eq(bookQueue.bookId, bookId), eq(bookQueue.userId, to.id)));

    // Um conjunto só junta livros da mesma casa.
    if (!to.housemate) {
      const left = await tx.delete(bookSetItem).where(eq(bookSetItem.bookId, bookId)).returning({ setId: bookSetItem.setId });
      if (left.length) await dropEmptySets(tx, left.map((l) => l.setId));
    }

    const notice = {
      byIds: [userId],
      before: { ownerId: userId, houseOnly: target.houseOnly },
      after: { ownerId: to.id, houseOnly },
      beforePhoto: null,
      updatedAt: new Date(),
    };
    await tx.insert(bookChange).values({ bookId, ...notice }).onConflictDoUpdate({ target: bookChange.bookId, set: notice });
  });
  return { sees: to.sees };
}
