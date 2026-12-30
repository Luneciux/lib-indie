import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { beforeEach, expect, test } from "vitest";
import type { Db } from "@/db";
import * as schema from "@/db/schema";
import { friendsOfMine } from "@/lib/friends";
import * as owners from "@/lib/house-owner";
import * as lib from "@/lib/library";
import { getSources } from "@/lib/list-sources";
import * as lists from "@/lib/lists";
import { setRead } from "@/lib/reading";
import { titleKey } from "@/lib/title";

let db: Db;

beforeEach(async () => {
  const pglite = drizzle(new PGlite(), { schema });
  await migrate(pglite, { migrationsFolder: "./drizzle" });
  db = pglite as unknown as Db;
  await db.insert(schema.user).values(
    ["ana", "bia", "caio", "duda"].map((id) => ({ id, name: id, email: `${id}@example.com` })),
  );
});

const friendShelf = async (who: string, friend: string) => (await friendsOfMine(db, who)).find((g) => g.id === friend);
const addOne = async (owner: string, title = "Dom Casmurro") =>
  (await lib.addBooks(db, owner, [{ title }]))[0]!.id;
const to = (name: string, extra: Partial<lib.PersonInput> = {}): lib.LoanInput => ({
  borrower: "new",
  newPerson: { name, ...extra },
});
const befriend = async (a: string, b: string) =>
  lib.acceptInvite(db, b, await lib.createInvite(db, a, "amigo"));
const makeFamily = async (a: string, b: string) => {
  const id = await lib.createFamily(db, a, "Silva");
  await lib.acceptInvite(db, b, await lib.createInvite(db, a, "familia", id));
  return id;
};
const live = (who: string, name: string, address = "") => lib.setMyHouse(db, who, "", { name, address });
/** Pede para morar com alguém, que responde pela casa e aceita. */
const moveIn = async (who: string, owner: string) => {
  const { id } = (await lib.getMyHouse(db, owner))!;
  expect(await lib.setMyHouse(db, who, id, { name: "", address: "" })).toBe(owner);
  await owners.answerHouseRequest(db, owner, who, true);
};
const familyOf = async (who: string) => (await lib.getFamily(db, who))!;

test("empresta, mostra com quem está e volta para a estante", async () => {
  const id = await addOne("ana");
  await lib.lendBook(db, "ana", id, { ...to("Tio Zé", { address: "Rua A, 10" }), dueOn: "2027-01-10" });
  expect((await lib.getShelf(db, "ana"))[0]!.loan).toMatchObject({ borrowerName: "Tio Zé", address: "Rua A, 10" });
  await expect(lib.lendBook(db, "ana", id, to("Outro"))).rejects.toThrow("já está com Tio Zé");
  await lib.returnBook(db, "ana", id);
  const after = (await lib.getBook(db, "ana", id))!;
  expect(after.loan).toBeNull();
  expect(after.history).toHaveLength(1);
});

test("dois empréstimos simultâneos: só um vale", async () => {
  const id = await addOne("ana");
  const results = await Promise.allSettled(
    ["X", "Y"].map((name) => lib.lendBook(db, "ana", id, to(name))),
  );
  expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
});

test("estranho não vê, não empresta, não dá baixa, não edita nem apaga", async () => {
  const id = await addOne("ana");
  await lib.lendBook(db, "ana", id, to("Zé"));
  expect(await lib.getBook(db, "duda", id)).toBeNull();
  expect(await lib.getBook(db, "duda", "nao-e-id")).toBeNull();
  expect(await friendShelf("duda", "ana")).toBeUndefined();
  await expect(lib.returnBook(db, "duda", id)).rejects.toThrow(lib.UserError);
  await expect(lib.lendBook(db, "duda", id, to("D"))).rejects.toThrow(lib.UserError);
  await expect(lib.updateBook(db, "duda", id, { title: "x", author: "", notes: "", genre: "", themes: [] })).rejects.toThrow(lib.UserError);
  await expect(lib.deleteBook(db, "duda", id)).rejects.toThrow(lib.UserError);
});

test("família compartilha a estante e dá baixa, mas só o dono apaga", async () => {
  const fam = await makeFamily("ana", "bia");
  const id = await addOne("ana");
  expect((await lib.getShelf(db, "bia")).map((b) => b.id)).toEqual([id]);
  await lib.lendBook(db, "bia", id, to("Zé"));
  await lib.returnBook(db, "bia", id);
  await expect(lib.deleteBook(db, "bia", id)).rejects.toThrow("Só o dono");
  await lib.leaveFamily(db, "bia", fam);
  expect(await lib.getShelf(db, "bia")).toEqual([]);
});

test("amigo vê a estante sem saber com quem está o livro", async () => {
  await befriend("ana", "caio");
  const id = await addOne("ana");
  await lib.lendBook(db, "ana", id, to("Zé", { address: "Rua Secreta" }));
  const shelf = (await friendShelf("caio", "ana"))!;
  expect(shelf.books[0]!.lent).toBe(true);
  expect(JSON.stringify(shelf)).not.toMatch(/Zé|Secreta/);
  expect(await lib.getBook(db, "caio", id)).toBeNull();
});

test("empréstimo pela conta aparece para quem pegou, mesmo sem ser amigo", async () => {
  const id = await addOne("ana");
  await expect(lib.lendBook(db, "ana", id, { borrower: "user:ninguem" })).rejects.toThrow("não existe mais");
  await expect(lib.lendBook(db, "ana", id, { borrower: "user:ana" })).rejects.toThrow("já é dessa pessoa");
  await lib.lendBook(db, "ana", id, { borrower: "user:caio" });
  expect((await lib.getBorrowed(db, "caio"))[0]).toMatchObject({ title: "Dom Casmurro", ownerName: "ana" });
  expect((await lib.getShelf(db, "ana"))[0]!.loan!.outside).toBe(true);
  expect(await lib.getBook(db, "caio", id)).toBeNull();
});

test("convite vale uma vez, não serve para quem criou e vence", async () => {
  const code = await lib.createInvite(db, "ana", "amigo");
  await expect(lib.acceptInvite(db, "ana", code)).rejects.toThrow("é seu");
  await lib.acceptInvite(db, "bia", code);
  await expect(lib.acceptInvite(db, "caio", code)).rejects.toThrow("já foi usado");
  expect((await lib.getFriends(db, "ana")).map((f) => f.id)).toEqual(["bia"]);
  const old = await lib.createInvite(db, "ana", "amigo");
  await db.update(schema.invite).set({ expiresAt: new Date(0) });
  await expect(lib.acceptInvite(db, "caio", old)).rejects.toThrow("venceu");
});

test("duas famílias: a casa e os livros aparecem nas duas, e uma não vê nada da outra", async () => {
  await live("ana", "Casa da Ana", "Rua A, 1");
  await live("bia", "Casa da Bia", "Rua B, 2");
  const silva = await makeFamily("ana", "bia");
  const souza = await lib.createFamily(db, "caio", "Souza");
  await lib.acceptInvite(db, "ana", await lib.createInvite(db, "caio", "familia", souza));
  await expect(lib.acceptInvite(db, "ana", await lib.createInvite(db, "caio", "familia"))).rejects.toThrow("já está nessa");

  const [mine, bias, caios] = [await addOne("ana", "A"), await addOne("bia", "B"), await addOne("caio", "C")];
  const titles = async (who: string) => (await lib.getShelf(db, who)).map((b) => b.title);
  expect(await titles("ana")).toEqual(["A", "B", "C"]);
  expect(await titles("bia")).toEqual(["A", "B"]);
  expect(await titles("caio")).toEqual(["A", "C"]);
  expect(await lib.getBook(db, "bia", caios)).toBeNull();
  expect(await lib.getBook(db, "caio", bias)).toBeNull();
  expect((await lib.getFamilies(db, "ana")).map((f) => [f.name, f.houses.map((h) => h.name)])).toEqual([
    ["Silva", ["Casa da Ana", "Casa da Bia"]],
    ["Souza", ["Casa da Ana"]],
  ]);
  expect((await lib.getHousehold(db, "caio")).houses.map((h) => h.name)).toEqual(["Casa da Ana"]);

  // Pessoa de uma família não aparece na outra, nem o contato dela em um livro que as duas veem.
  await lib.addPerson(db, "ana", { name: "Vó Lu", inFamily: true, familyId: silva, contact: "123", address: "Rua Secreta" });
  const lu = (await lib.getPeople(db, "bia"))[0]!;
  expect(await lib.getPeople(db, "caio")).toEqual([]);
  await expect(lib.updatePerson(db, "caio", lu.id, { name: "X" })).rejects.toThrow("não encontrada");
  await lib.lendBook(db, "ana", mine, { borrower: `person:${lu.id}` });
  expect((await lib.getBook(db, "bia", mine))!.loan).toMatchObject({ borrowerName: "Vó Lu", contact: "123" });
  expect((await lib.getBook(db, "caio", mine))!.loan).toMatchObject({ borrowerName: "Vó Lu", contact: "", address: "" });
  expect((await lib.getShelf(db, "caio"))[0]!.loan!.outside).toBe(true);
  expect((await lib.getShelf(db, "bia"))[0]!.loan!.outside).toBe(false);

  // Nem a casa da outra família pode ser usada, nem convidar em nome dela.
  const biaHouse = (await lib.getMyHouse(db, "bia"))!.id;
  await expect(
    lib.addPerson(db, "ana", { name: "Z", inFamily: true, familyId: souza, houseId: biaHouse }),
  ).rejects.toThrow("não é da sua");
  await expect(lib.createInvite(db, "caio", "familia", silva)).rejects.toThrow("não está nessa");
  await expect(lib.renameFamily(db, "caio", silva, "X")).rejects.toThrow("não está nessa");

  // Sair de uma não mexe na outra.
  await lib.leaveFamily(db, "ana", silva);
  expect((await familyOf("ana")).name).toBe("Souza");
  expect((await familyOf("ana")).houses.map((h) => h.name)).toEqual(["Casa da Ana"]);
  expect((await familyOf("bia")).houses.map((h) => h.name)).toEqual(["Casa da Bia"]);
  expect(await titles("bia")).toEqual(["B"]);
  expect(await titles("ana")).toEqual(["A", "C"]);
  expect(await lib.getPeople(db, "caio")).toEqual([]);
});

test("título é obrigatório, capa só de sites conhecidos e chave ignora acento", async () => {
  await expect(lib.addBooks(db, "ana", [{ title: "  " }])).rejects.toThrow("título");
  await lib.addBooks(db, "ana", [{ title: "A", coverUrl: "javascript:alert(1)" }]);
  await lib.addBooks(db, "ana", [{ title: "B", coverUrl: "https://example.com/x.jpg" }]);
  expect((await lib.getShelf(db, "ana")).map((b) => b.coverUrl)).toEqual([null, null]);
  expect(titleKey("Memórias Póstumas!")).toBe(titleKey("MEMORIAS POSTUMAS"));
});

test("pessoa nova entra no cadastro uma vez, vai para o grupo certo e a família também usa", async () => {
  await makeFamily("ana", "bia");
  await befriend("ana", "caio");
  const [first, second] = [await addOne("ana", "A"), await addOne("ana", "B")];
  await lib.lendBook(db, "ana", first, to("Vó Lu", { inFamily: true, contact: "123" }));
  await lib.lendBook(db, "bia", second, to("vó lu"));
  const [saved, ...rest] = await lib.getPeople(db, "bia");
  expect(rest).toEqual([]);
  expect(await lib.getBorrowers(db, "bia", ["ana"])).toEqual([
    {
      label: "Família",
      options: [
        { value: "user:bia", name: "bia (eu)", image: null },
        { value: `person:${saved!.id}`, name: "Vó Lu", image: null },
      ],
    },
  ]);
  expect((await lib.getBorrowers(db, "ana", ["ana"]))[1]).toEqual({
    label: "Amigos",
    options: [{ value: "user:caio", name: "caio", image: null }],
  });

  // Contato corrigido vale para o empréstimo aberto; apagar a pessoa mantém o nome.
  await lib.updatePerson(db, "bia", saved!.id, { name: "Vó Lu", contact: "456" });
  expect((await lib.getBook(db, "ana", first))!.loan!.contact).toBe("456");
  await lib.deletePerson(db, "ana", saved!.id);
  expect((await lib.getHistory(db, "ana")).map((h) => h.borrowerName)).toEqual(["Vó Lu", "Vó Lu"]);
});

test("pessoa cadastrada por outra casa não pode ser usada, vista nem alterada", async () => {
  await lib.addPerson(db, "ana", { name: "Zé" });
  const id = (await lib.getPeople(db, "ana"))[0]!.id;
  expect(await lib.getPeople(db, "duda")).toEqual([]);
  const other = await addOne("duda");
  await expect(lib.lendBook(db, "duda", other, { borrower: `person:${id}` })).rejects.toThrow("não está mais");
  await expect(lib.lendBook(db, "duda", other, { borrower: "" })).rejects.toThrow("Escolha quem");
  await expect(lib.updatePerson(db, "duda", id, { name: "X" })).rejects.toThrow("não encontrada");
  await expect(lib.deletePerson(db, "duda", id)).rejects.toThrow("não encontrada");
  expect(await lib.getPeople(db, "ana")).toHaveLength(1);
});

test("histórico mostra o que saiu, o que voltou e o que eu peguei, só para quem pode", async () => {
  await befriend("ana", "caio");
  const id = await addOne("ana");
  await lib.lendBook(db, "ana", id, { borrower: "user:caio" });
  await lib.returnBook(db, "ana", id);
  await lib.lendBook(db, "ana", id, to("Zé"));
  expect((await lib.getHistory(db, "ana")).map((h) => [h.borrowerName, h.returnedAt !== null])).toEqual([
    ["Zé", false],
    ["caio", true],
  ]);
  expect((await lib.getHistory(db, "caio")).map((h) => h.borrowerName)).toEqual(["caio"]);
  expect(await lib.getHistory(db, "duda")).toEqual([]);
});

test("listas são pessoais, só aceitam livros visíveis e não apagam livros", async () => {
  const fam = await makeFamily("ana", "bia");
  const [mine, hers, foreign] = [await addOne("ana", "A"), await addOne("bia", "B"), await addOne("duda", "C")];
  await expect(lists.createList(db, "ana", " ")).rejects.toThrow("nome");
  const list = await lists.createList(db, "ana", "Férias");
  await lists.setInList(db, "ana", list, [mine, hers, foreign], true);
  await lists.setInList(db, "ana", list, [mine], true);
  const names = async () => (await lists.getLists(db, "ana"))[0]!.books.map((b) => b.title).sort();
  expect(await names()).toEqual(["A", "B"]);
  expect(await lists.getLists(db, "bia")).toEqual([]);
  await expect(lists.setInList(db, "bia", list, [hers], true)).rejects.toThrow("não encontrada");
  await expect(lists.deleteList(db, "bia", list)).rejects.toThrow("não encontrada");
  await lists.setInList(db, "ana", list, [mine], false);
  expect(await names()).toEqual(["B"]);
  await lib.leaveFamily(db, "bia", fam);
  expect(await names()).toEqual([]);
  await lists.deleteList(db, "ana", list);
  expect(await lib.getShelf(db, "ana")).toHaveLength(1);
});

test("lista conta a obra: dois exemplares aparecem uma vez e saem juntos", async () => {
  const ids = (await lib.addBooks(db, "ana", [{ title: "O Peregrino", author: "John Bunyan" }, { title: "O peregrino" }, { title: "Helena" }])).map((x) => x.id);
  const id = await lists.createList(db, "ana", "2026");
  const now = async () => (await lists.getLists(db, "ana"))[0]!;
  // Listas de antes podem ter os dois.
  await db.insert(schema.listItem).values(ids.map((bookId) => ({ listId: id, bookId })));
  expect((await now()).books).toHaveLength(2);
  expect((await now()).bookIds.sort()).toEqual([...ids].sort());
  await lists.setInList(db, "ana", id, [ids[1]!], false);
  expect((await now()).books.map((b) => b.title)).toEqual(["Helena"]);
  await lists.setInList(db, "ana", id, [ids[0]!, ids[1]!], true);
  expect(await db.select().from(schema.listItem)).toHaveLength(2);
});

test("filtro por outra lista: vale a obra, sem a própria lista nem as que não têm nada para somar", async () => {
  const [a, copy, b] = (await lib.addBooks(db, "ana", [{ title: "Iracema" }, { title: "IRACEMA" }, { title: "Helena" }])).map((x) => x.id);
  const [from, to, empty] = [await lists.createList(db, "ana", "2025"), await lists.createList(db, "ana", "2026"), await lists.createList(db, "ana", "Vazia")];
  await lists.setInList(db, "ana", from, [a!], true);
  await lists.setInList(db, "ana", to, [b!], true);
  await setRead(db, "ana", [b!], []);
  const books = await lib.getShelf(db, "ana");
  const found = await getSources(db, "ana", books, to);
  expect(found.map((s) => [s.name, [...s.bookIds].sort()])).toEqual([["Já li", [b]], ["2025", [a!, copy!].sort()]]);
  expect(found.some((s) => s.id === empty)).toBe(false);
  expect(await getSources(db, "bia", books, "")).toEqual([]);
});

test("capa e gênero: procurados uma vez, sem trocar o que a pessoa escolheu", async () => {
  const id = await addOne("ana");
  const url = (n: number) => `https://covers.openlibrary.org/b/id/${n}-L.jpg?default=false`;
  const missing = async () => (await lib.booksMissingInfo(db, "ana")).length;
  expect(await missing()).toBe(1);
  await lib.fillInfo(db, "duda", id, { coverUrl: url(9), genre: "Terror", themes: [] });
  expect(await missing()).toBe(1);
  await lib.fillInfo(db, "ana", id, { coverUrl: null, genre: "", themes: [] });
  expect(await missing()).toBe(0);
  await lib.updateBook(db, "ana", id, { title: "Dom Casmurro", author: "Machado", notes: "", genre: "Romance", themes: ["Amor", "x"] });
  expect(await missing()).toBe(1);
  await lib.fillInfo(db, "ana", id, { coverUrl: url(1), genre: "Terror", themes: [] });
  expect(await lib.getBook(db, "ana", id)).toMatchObject({ coverUrl: url(1), genre: "Romance", themes: ["Amor"] });
  await expect(lib.setCover(db, "duda", id, url(2))).rejects.toThrow("Só o dono");
  await expect(lib.setCover(db, "ana", id, "https://example.com/a.jpg")).rejects.toThrow("não pode");
  await lib.setCover(db, "ana", id, null);
  await lib.fillInfo(db, "ana", id, { coverUrl: url(3), genre: "", themes: [] });
  expect((await lib.getBook(db, "ana", id))!.coverUrl).toBeNull();
});

test("ISBN pela capa: procurado de novo se a capa muda, sem trocar o que a pessoa informou", async () => {
  const id = await addOne("ana");
  const url = (n: number) => `https://covers.openlibrary.org/b/id/${n}-L.jpg?default=false`;
  const [a, b] = ["9788501114785", "9786580309313"];
  const left = async () => (await lib.booksMissingIsbn(db, "ana")).length;
  const isbn = async () => (await lib.getBook(db, "ana", id))!.isbn;
  const edit = (more: { isbn?: string; title?: string } = {}) => lib.updateBook(db, "ana", id, { title: "Dom Casmurro", author: "Machado", notes: "", genre: "", themes: [], ...more });
  expect(await left()).toBe(0);
  await lib.setCover(db, "ana", id, url(1));
  expect(await left()).toBe(1);
  await lib.fillIsbn(db, id, url(9), b);
  expect(await isbn()).toBeNull();
  await lib.fillIsbn(db, id, url(1), a);
  expect([await isbn(), await left()]).toEqual([a, 0]);
  await lib.setCover(db, "ana", id, url(2));
  expect(await left()).toBe(1);
  await lib.fillIsbn(db, id, url(2), null);
  expect([await isbn(), await left()]).toEqual([null, 0]);
  // Título corrigido: vale procurar de novo.
  await edit({ title: "Dom Casmurro 2" });
  expect(await left()).toBe(1);
  await expect(edit({ isbn: "9788501114786" })).rejects.toThrow("não confere");
  await edit({ isbn: "978-85-0111-478-5" });
  await lib.setCover(db, "ana", id, url(3));
  await lib.fillIsbn(db, id, url(3), b);
  expect([await isbn(), await left()]).toEqual([a, 0]);
  await edit({ isbn: "" });
  expect([await isbn(), await left()]).toEqual([null, 0]);
});

test("livro escondido some para a família e os amigos; bloqueado aparece, mas só o dono empresta", async () => {
  await makeFamily("ana", "bia");
  await befriend("ana", "caio");
  const id = await addOne("ana");
  const list = await lists.createList(db, "bia", "Ler");
  await lists.setInList(db, "bia", list, [id], true);
  await lib.lendBook(db, "ana", id, to("Zé"));
  expect((await lib.getShelf(db, "bia"))[0]!.loan!.outside).toBe(true);
  await lib.returnBook(db, "ana", id);

  await expect(lib.setPrivacy(db, "bia", id, "escondido")).rejects.toThrow("Só o dono");
  await lib.setPrivacy(db, "ana", id, "escondido");
  expect(await lib.getShelf(db, "bia")).toEqual([]);
  expect(await lib.getBook(db, "bia", id)).toBeNull();
  expect(await lib.getHistory(db, "bia")).toEqual([]);
  expect((await lists.getLists(db, "bia"))[0]!.books).toEqual([]);
  expect((await friendShelf("caio", "ana"))!.books).toEqual([]);
  await expect(lib.lendBook(db, "bia", id, to("Zé"))).rejects.toThrow("não encontrado");
  expect(await lib.getShelf(db, "ana")).toHaveLength(1);

  await lib.setPrivacy(db, "ana", id, "bloqueado");
  expect(await lib.getShelf(db, "bia")).toHaveLength(1);
  await expect(lib.lendBook(db, "bia", id, to("Zé"))).rejects.toThrow("bloqueou");
  await lib.lendBook(db, "ana", id, { borrower: "user:bia" });
  expect((await lib.getShelf(db, "ana"))[0]!.loan!.outside).toBe(false);
});

test("família com várias casas: o livro mostra a casa e o endereço de quem está com ele", async () => {
  await live("ana", "Casa da Ana", "Rua A, 1");
  await live("bia", "Casa da Vó", "Rua B, 2");
  const fam = await makeFamily("ana", "bia");
  const second = (await familyOf("ana")).houses[1];
  await lib.addPerson(db, "ana", { name: "Vó Lu", inFamily: true, houseId: second!.id });
  expect((await lib.getBorrowers(db, "ana", ["ana"])).map((g) => [g.label, g.options.map((o) => o.name)])).toEqual([
    ["Casa da Vó", ["bia", "Vó Lu"]],
  ]);
  const id = await addOne("ana");
  await lib.lendBook(db, "ana", id, { borrower: "user:bia" });
  expect(await lib.getBook(db, "bia", id)).toMatchObject({
    house: "Casa da Ana",
    loan: { house: "Casa da Vó", address: "Rua B, 2" },
  });

  // A casa de quem tem conta não sai sozinha; a outra sai sem apagar ninguém.
  await expect(lib.removeHouse(db, "ana", fam, second!.id)).rejects.toThrow("Alguém com conta");
  await lib.addHouse(db, "ana", fam, { name: "Sítio", address: "Rua C, 3" });
  const farm = (await familyOf("bia")).houses[2]!.id;
  await lib.updatePerson(db, "bia", (await lib.getPeople(db, "bia"))[0]!.id, { name: "Vó Lu", inFamily: true, houseId: farm });
  await expect(lib.removeHouse(db, "bia", fam, farm)).rejects.toThrow("Só o dono e os admins");
  await lib.removeHouse(db, "ana", fam, farm);
  expect((await lib.getPeople(db, "ana")).map((p) => [p.name, p.houseId, p.address])).toEqual([["Vó Lu", null, "Rua C, 3"]]);
  expect(await db.select().from(schema.house)).toHaveLength(2);
});

test("cada um cria a própria casa, leva para a família e leva embora", async () => {
  await live("ana", "Casa da Ana", "Rua A, 1");
  await live("bia", "Casa da Bia", "Rua B, 2");
  const fam = await makeFamily("ana", "bia");
  expect((await lib.getFamily(db, "ana"))!.houses.map((h) => h.name)).toEqual(["Casa da Ana", "Casa da Bia"]);
  const [ana, bia] = [(await lib.getMyHouse(db, "ana"))!.id, (await lib.getMyHouse(db, "bia"))!.id];
  await lib.addPerson(db, "bia", { name: "Mora com a Bia", inFamily: true, houseId: bia });
  await lib.addPerson(db, "bia", { name: "Mora com a Ana", inFamily: true, houseId: ana });
  await lib.addPerson(db, "ana", { name: "Da Ana, na casa da Bia", inFamily: true, houseId: bia });

  await lib.leaveFamily(db, "bia", fam);
  expect((await lib.getMyHouse(db, "bia"))!.id).toBe(bia);
  expect((await lib.getFamily(db, "ana"))!.houses.map((h) => h.id)).toEqual([ana]);
  const people = async (id: string) => (await lib.getPeople(db, id)).map((p) => [p.name, p.houseId, p.address]);
  expect(await people("bia")).toEqual([
    ["Mora com a Ana", null, "Rua A, 1"],
    ["Mora com a Bia", bia, ""],
  ]);
  expect(await people("ana")).toEqual([["Da Ana, na casa da Bia", null, "Rua B, 2"]]);
});

test("quem divide a casa sai da família e a casa fica nas duas pontas", async () => {
  await live("ana", "Casa", "Rua A, 1");
  await live("bia", "Kitnet");
  const fam = await makeFamily("ana", "bia");
  const id = (await lib.getMyHouse(db, "ana"))!.id;
  await moveIn("bia", "ana");
  await lib.leaveFamily(db, "bia", fam);
  expect((await lib.getMyHouse(db, "bia"))!.id).toBe(id);
  expect((await familyOf("ana")).houses.map((h) => h.name)).toEqual(["Casa", "Kitnet"]);
  // A última pessoa sai: a família e as casas sem morador somem, a dela não.
  await lib.leaveFamily(db, "ana", fam);
  expect(await lib.getFamilies(db, "ana")).toEqual([]);
  expect((await db.select().from(schema.house)).map((h) => h.id)).toEqual([id]);
});

test("casal na mesma casa: o convite junta os dois, e cada um pode ter outras famílias", async () => {
  await live("ana", "Casa da Ana");
  await live("bia", "Casa da Bia");
  await live("caio", "Casa do Caio");
  await lib.addPerson(db, "bia", { name: "Tio", inFamily: true });
  const silva = await lib.createFamily(db, "ana", "Silva");
  await lib.inviteToHouse(db, "ana", "bia");
  const home = (await lib.getMyHouse(db, "ana"))!.id;
  expect((await lib.getNotices(db, "bia")).houses).toMatchObject([{ id: home, fromName: "ana" }]);
  await expect(lib.answerHouseInvite(db, "caio", home, true)).rejects.toThrow("cancelado");
  await lib.answerHouseInvite(db, "bia", home, true);
  expect((await lib.getMyHouse(db, "bia"))!.id).toBe(home);
  expect((await familyOf("bia")).id).toBe(silva);
  expect((await familyOf("ana")).houses.map((h) => h.name)).toEqual(["Casa da Ana"]);
  expect((await lib.getPeople(db, "ana")).map((p) => p.name)).toEqual(["Tio"]);
  await expect(lib.inviteToHouse(db, "ana", "bia")).rejects.toThrow("já mora");

  // A Bia entra na família do Caio. A Ana só recebe o convite, e até aceitar não vê nada de lá.
  const souza = await lib.createFamily(db, "caio", "Souza");
  await lib.acceptInvite(db, "bia", await lib.createInvite(db, "caio", "familia", souza));
  await addOne("caio", "Do Caio");
  expect(await lib.getShelf(db, "bia")).toHaveLength(1);
  expect(await lib.getShelf(db, "ana")).toEqual([]);
  expect((await lib.getFamilies(db, "caio"))[0]!.members.map((m) => m.id)).toEqual(["bia", "caio"]);
  const [notice] = (await lib.getNotices(db, "ana")).families;
  expect(notice).toMatchObject({ familyName: "Souza", fromName: "bia" });
  await lib.answerFamilyInvite(db, "ana", notice!.id, true);
  expect(await lib.getShelf(db, "ana")).toHaveLength(1);
});

test("busca de contas: por nome sem acento ou e-mail inteiro, com o e-mail escondido", async () => {
  await db.insert(schema.user).values({ id: "ze", name: "José Antônio", email: "ze.antonio@example.com" });
  await befriend("ana", "caio");
  const find = async (q: string) => (await lib.searchUsers(db, "ana", q)).map((u) => [u.id, u.email, u.relation]);
  expect(await find("jose an")).toEqual([["ze", "ze•••@example.com", null]]);
  expect(await find("ANTÔ")).toHaveLength(1);
  expect(await find("ze.antonio@EXAMPLE.com")).toHaveLength(1);
  expect(await find("ze.antonio@")).toEqual([]);
  expect(await find("caio")).toEqual([["caio", "ca•••@example.com", "amigo"]]);
  expect(await find("ana")).toEqual([]);
  expect(await find("%")).toEqual([]);
  expect(await find("a")).toEqual([]);
});

test("convite para a família: avisa a pessoa certa, que aceita ou recusa", async () => {
  const fam = await lib.createFamily(db, "ana", "Silva");
  await live("bia", "Casa da Bia");
  await expect(lib.inviteToFamily(db, "ana", fam, "ninguem")).rejects.toThrow("não existe mais");
  await expect(lib.inviteToFamily(db, "ana", fam, "ana")).rejects.toThrow("já está na família");
  await expect(lib.inviteToFamily(db, "caio", fam, "bia")).rejects.toThrow("não está nessa");
  await lib.inviteToFamily(db, "ana", fam, "bia");
  await expect(lib.inviteToFamily(db, "ana", fam, "bia")).rejects.toThrow("esperando resposta");
  const [notice, ...rest] = (await lib.getNotices(db, "bia")).families;
  expect(rest).toEqual([]);
  expect(notice).toMatchObject({ familyName: "Silva", fromName: "ana" });
  expect((await lib.getNotices(db, "caio")).families).toEqual([]);

  // Outra pessoa não aceita, não recusa e não cancela o convite.
  await expect(lib.answerFamilyInvite(db, "caio", notice!.id, true)).rejects.toThrow("cancelado");
  await lib.answerFamilyInvite(db, "caio", notice!.id, false);
  await expect(lib.cancelFamilyInvite(db, "caio", notice!.id)).rejects.toThrow("não está nessa família");
  expect(await lib.answerFamilyInvite(db, "bia", notice!.id, true)).toBe(fam);
  expect((await familyOf("ana")).members.map((m) => m.id)).toEqual(["ana", "bia"]);
  expect((await familyOf("ana")).houses.map((h) => h.name)).toEqual(["Casa da Bia"]);
  expect(await lib.getSentInvites(db, fam)).toEqual([]);

  await lib.inviteToFamily(db, "ana", fam, "caio");
  await lib.answerFamilyInvite(db, "caio", (await lib.getNotices(db, "caio")).families[0]!.id, false);
  expect(await lib.getFamily(db, "caio")).toBeNull();
  expect((await lib.getNotices(db, "caio")).families).toEqual([]);
});

test("procura uma casa e chama o responsável: a casa entra, e quem mora nela é convidado", async () => {
  await live("ana", "Casa da Ana");
  await live("bia", "Chácara Áurea", "Rua Secreta, 1");
  await lib.acceptHouseLink(db, "duda", await lib.createInvite(db, "bia", "casa"));
  const fam = await lib.createFamily(db, "ana", "Silva");
  const { id } = (await lib.getMyHouse(db, "bia"))!;
  const find = (q: string) => lib.searchHouses(db, "ana", fam, q);
  expect(await find("aurea")).toEqual([{ id, name: "Chácara Áurea", ownerName: "bia", ownerEmail: "b•••@example.com", status: null }]);
  expect(await find("bia@example.com")).toHaveLength(1);
  expect(await find("bia@exam")).toEqual([]);
  // Quem não é o responsável não serve de atalho, nem a minha própria casa.
  expect(await find("duda")).toEqual([]);
  expect(await find("casa da ana")).toEqual([]);
  await expect(lib.searchHouses(db, "caio", fam, "aurea")).rejects.toThrow("não está nessa");
  await expect(lib.inviteHouse(db, "caio", fam, id)).rejects.toThrow("não está nessa");
  await expect(lib.inviteHouse(db, "ana", fam, "x")).rejects.toThrow("responsável");

  await lib.inviteHouse(db, "ana", fam, id);
  expect((await find("aurea"))[0]!.status).toBe("convidada");
  await expect(lib.inviteHouse(db, "ana", fam, id)).rejects.toThrow("esperando resposta");
  expect((await familyOf("ana")).houses).toHaveLength(1);
  const invites = (await lib.getNotices(db, "bia")).families;
  await lib.answerFamilyInvite(db, "bia", invites[0]!.id, true);
  expect((await familyOf("ana")).houses.map((h) => h.name)).toEqual(["Casa da Ana", "Chácara Áurea"]);
  expect((await find("aurea"))[0]!.status).toBe("dentro");
  expect((await lib.getNotices(db, "duda")).families).toHaveLength(1);
});

test("pedido de amizade: só vale depois do aceite, e dois pedidos cruzados viram amizade", async () => {
  await lib.askFriend(db, "ana", "bia");
  await lib.askFriend(db, "ana", "bia");
  expect(await lib.getFriends(db, "ana")).toEqual([]);
  expect((await lib.getNotices(db, "bia")).friends.map((f) => f.id)).toEqual(["ana"]);
  expect(await lib.answerFriend(db, "caio", "ana", true)).toBe(false);
  expect(await lib.answerFriend(db, "bia", "ana", false)).toBe(true);
  expect(await lib.getFriends(db, "bia")).toEqual([]);
  await expect(lib.askFriend(db, "ana", "ana")).rejects.toThrow("é a sua");

  await lib.askFriend(db, "ana", "bia");
  await lib.askFriend(db, "bia", "ana");
  expect((await lib.getFriends(db, "ana")).map((f) => f.id)).toEqual(["bia"]);
  expect((await lib.getNotices(db, "bia")).friends).toEqual([]);
  await expect(lib.askFriend(db, "ana", "bia")).rejects.toThrow("já são amigos");
});

test("a migração leva casas, moradores e pessoas para o modelo de várias famílias", async () => {
  const [{ readFileSync }, { default: journal }] = [await import("node:fs"), await import("../drizzle/meta/_journal.json")];
  const old = new PGlite();
  const run = (tag: string) => old.exec(readFileSync(`drizzle/${tag}.sql`, "utf8"));
  const tags = journal.entries.map((e) => e.tag);
  const at = tags.indexOf("0005_varias_familias");
  for (const tag of tags.slice(0, at)) await run(tag);
  const [f, h1, h2] = [1, 2, 3].map((n) => `00000000-0000-4000-8000-00000000000${n}`);
  await old.exec(`
    insert into "user" (id, name, email) values ('a', 'A', 'a@x'), ('b', 'B', 'b@x');
    insert into family (id, name) values ('${f}', 'Silva');
    insert into house (id, name, family_id, owner_id) values ('${h1}', 'Da família', '${f}', null), ('${h2}', 'Só do B', null, 'b');
    insert into family_member (user_id, family_id, house_id) values ('a', '${f}', '${h1}');
    insert into person (owner_id, name, in_family) values ('a', 'Vó', true), ('a', 'Vizinho', false), ('b', 'Tio', true);
  `);
  await run(tags[at]!);
  const rows = async (query: string) => (await old.query(query)).rows;
  expect(await rows("select user_id, house_id from resident order by 1")).toEqual([
    { user_id: "a", house_id: h1 },
    { user_id: "b", house_id: h2 },
  ]);
  expect(await rows("select family_id, house_id from family_house")).toEqual([{ family_id: f, house_id: h1 }]);
  expect(await rows("select name, family_id from person order by name")).toEqual([
    { name: "Tio", family_id: null },
    { name: "Vizinho", family_id: null },
    { name: "Vó", family_id: f },
  ]);
  // Apagar a família não leva a casa junto.
  await old.exec("delete from family");
  expect(await rows("select id from house")).toHaveLength(2);
});

test("outra família não vê nem mexe nas minhas casas", async () => {
  const silva = await lib.createFamily(db, "ana", "Silva");
  const souza = await lib.createFamily(db, "duda", "Souza");
  await lib.addHouse(db, "ana", silva, { name: "Casa", address: "Rua Secreta" });
  const id = (await familyOf("ana")).houses[0]!.id;
  expect((await familyOf("duda")).houses).toEqual([]);
  await expect(lib.updateHouse(db, "duda", id, { name: "X", address: "" })).rejects.toThrow("não é da sua");
  await expect(lib.removeHouse(db, "duda", souza, id)).rejects.toThrow("não é da sua");
  await expect(lib.removeHouse(db, "duda", silva, id)).rejects.toThrow("não está nessa");
  await expect(lib.setMyHouse(db, "duda", id, { name: "", address: "" })).rejects.toThrow("não é da sua");
  await expect(lib.addPerson(db, "duda", { name: "Z", inFamily: true, houseId: id })).rejects.toThrow("não é da sua");
  await expect(lib.addHouse(db, "duda", silva, { name: "X", address: "" })).rejects.toThrow("não está nessa");
  await expect(lib.addHouse(db, "caio", "", { name: "X", address: "" })).rejects.toThrow("Crie a família");
});

test("foto da capa: só o dono põe, e trocar de capa apaga a foto", async () => {
  const [{ id }] = (await lib.addBooks(db, "ana", [{ title: "A Anatomia de um Luto" }])) as [{ id: string }];
  const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 1]);
  await expect(lib.setCoverPhoto(db, "bia", id, jpeg)).rejects.toThrow("Só o dono");
  await expect(lib.setCoverPhoto(db, "ana", id, new Uint8Array([1, 2, 3]))).rejects.toThrow("não funciona");
  await lib.setCoverPhoto(db, "ana", id, jpeg);
  const photo = (await lib.getBook(db, "ana", id))!.coverUrl!.split("/").pop()!;
  expect([...(await lib.getCoverPhoto(db, photo))!]).toEqual([...jpeg]);
  await lib.setCover(db, "ana", id, null);
  expect(await lib.getCoverPhoto(db, photo)).toBeNull();
});
