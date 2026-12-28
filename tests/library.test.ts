import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { beforeEach, expect, test } from "vitest";
import type { Db } from "@/db";
import * as schema from "@/db/schema";
import * as lib from "@/lib/library";
import * as lists from "@/lib/lists";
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

const addOne = async (owner: string, title = "Dom Casmurro") =>
  (await lib.addBooks(db, owner, [{ title }]))[0]!.id;
const to = (name: string, extra: Partial<lib.PersonInput> = {}): lib.LoanInput => ({
  borrower: "new",
  newPerson: { name, ...extra },
});
const befriend = async (a: string, b: string) =>
  lib.acceptInvite(db, b, await lib.createInvite(db, a, "amigo"));
const makeFamily = async (a: string, b: string) => {
  await lib.createFamily(db, a, "Silva");
  await lib.acceptInvite(db, b, await lib.createInvite(db, a, "familia"));
};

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
  expect(await lib.getFriendShelf(db, "duda", "ana")).toBeNull();
  await expect(lib.returnBook(db, "duda", id)).rejects.toThrow(lib.UserError);
  await expect(lib.lendBook(db, "duda", id, to("D"))).rejects.toThrow(lib.UserError);
  await expect(lib.updateBook(db, "duda", id, { title: "x", author: "", notes: "", genre: "", themes: [] })).rejects.toThrow(lib.UserError);
  await expect(lib.deleteBook(db, "duda", id)).rejects.toThrow(lib.UserError);
});

test("família compartilha a estante e dá baixa, mas só o dono apaga", async () => {
  await makeFamily("ana", "bia");
  const id = await addOne("ana");
  expect((await lib.getShelf(db, "bia")).map((b) => b.id)).toEqual([id]);
  await lib.lendBook(db, "bia", id, to("Zé"));
  await lib.returnBook(db, "bia", id);
  await expect(lib.deleteBook(db, "bia", id)).rejects.toThrow("Só o dono");
  await lib.leaveFamily(db, "bia");
  expect(await lib.getShelf(db, "bia")).toEqual([]);
});

test("amigo vê a estante sem saber com quem está o livro", async () => {
  await befriend("ana", "caio");
  const id = await addOne("ana");
  await lib.lendBook(db, "ana", id, to("Zé", { address: "Rua Secreta" }));
  const shelf = (await lib.getFriendShelf(db, "caio", "ana"))!;
  expect(shelf.books[0]!.lent).toBe(true);
  expect(JSON.stringify(shelf)).not.toMatch(/Zé|Secreta/);
  expect(await lib.getBook(db, "caio", id)).toBeNull();
});

test("empréstimo pela conta aparece para quem pegou, e só vale para contatos", async () => {
  await befriend("ana", "caio");
  const id = await addOne("ana");
  await expect(lib.lendBook(db, "ana", id, { borrower: "user:duda" })).rejects.toThrow("não está nos seus amigos");
  await lib.lendBook(db, "ana", id, { borrower: "user:caio" });
  expect((await lib.getBorrowed(db, "caio"))[0]).toMatchObject({ title: "Dom Casmurro", ownerName: "ana" });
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

test("quem já tem família não entra em outra, e o convite continua valendo", async () => {
  await makeFamily("ana", "bia");
  await lib.createFamily(db, "caio", "Souza");
  const code = await lib.createInvite(db, "caio", "familia");
  await expect(lib.acceptInvite(db, "bia", code)).rejects.toThrow("já está em uma família");
  await lib.acceptInvite(db, "duda", code);
  expect((await lib.getFamily(db, "caio"))!.members).toHaveLength(2);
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
  expect(await lib.getBorrowers(db, "bia", "ana")).toEqual([
    {
      label: "Família",
      options: [
        { value: "user:bia", name: "bia (eu)" },
        { value: `person:${saved!.id}`, name: "Vó Lu" },
      ],
    },
  ]);
  expect((await lib.getBorrowers(db, "ana", "ana"))[1]).toEqual({
    label: "Amigos",
    options: [{ value: "user:caio", name: "caio" }],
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
  await lib.deletePerson(db, "duda", id);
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
  await makeFamily("ana", "bia");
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
  await lib.leaveFamily(db, "bia");
  expect(await names()).toEqual([]);
  await lists.deleteList(db, "ana", list);
  expect(await lib.getShelf(db, "ana")).toHaveLength(1);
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
  expect((await lib.getFriendShelf(db, "caio", "ana"))!.books).toEqual([]);
  await expect(lib.lendBook(db, "bia", id, to("Zé"))).rejects.toThrow("não encontrado");
  expect(await lib.getShelf(db, "ana")).toHaveLength(1);

  await lib.setPrivacy(db, "ana", id, "bloqueado");
  expect(await lib.getShelf(db, "bia")).toHaveLength(1);
  await expect(lib.lendBook(db, "bia", id, to("Zé"))).rejects.toThrow("bloqueou");
  await lib.lendBook(db, "ana", id, { borrower: "user:bia" });
  expect((await lib.getShelf(db, "ana"))[0]!.loan!.outside).toBe(false);
});

test("família com várias casas: o livro mostra a casa e o endereço de quem está com ele", async () => {
  await makeFamily("ana", "bia");
  await lib.addHouse(db, "ana", { name: "Casa da Ana", address: "Rua A, 1" });
  await lib.addHouse(db, "bia", { name: "Casa da Vó", address: "Rua B, 2" });
  const [first, second] = (await lib.getFamily(db, "ana"))!.houses;
  await lib.setMemberHouse(db, "ana", "ana", first!.id);
  await lib.setMemberHouse(db, "ana", "bia", second!.id);
  await lib.addPerson(db, "ana", { name: "Vó Lu", inFamily: true, houseId: second!.id });
  expect((await lib.getBorrowers(db, "ana", "ana")).map((g) => [g.label, g.options.map((o) => o.name)])).toEqual([
    ["Casa da Vó", ["bia", "Vó Lu"]],
  ]);
  const id = await addOne("ana");
  await lib.lendBook(db, "ana", id, { borrower: "user:bia" });
  expect(await lib.getBook(db, "bia", id)).toMatchObject({
    house: "Casa da Ana",
    loan: { house: "Casa da Vó", address: "Rua B, 2" },
  });

  // Apagar a casa não apaga ninguém.
  await lib.deleteHouse(db, "bia", second!.id);
  expect((await lib.getPeople(db, "ana")).map((p) => [p.name, p.houseId])).toEqual([["Vó Lu", null]]);
});

test("cada um cria a própria casa, leva para a família e leva embora", async () => {
  await lib.setMyHouse(db, "ana", "", { name: "Casa da Ana", address: "Rua A, 1" });
  await lib.setMyHouse(db, "bia", "", { name: "Casa da Bia", address: "Rua B, 2" });
  await makeFamily("ana", "bia");
  expect((await lib.getFamily(db, "ana"))!.houses.map((h) => h.name)).toEqual(["Casa da Ana", "Casa da Bia"]);
  const [ana, bia] = [(await lib.getMyHouse(db, "ana"))!.id, (await lib.getMyHouse(db, "bia"))!.id];
  await lib.addPerson(db, "bia", { name: "Mora com a Bia", inFamily: true, houseId: bia });
  await lib.addPerson(db, "bia", { name: "Mora com a Ana", inFamily: true, houseId: ana });
  await lib.addPerson(db, "ana", { name: "Da Ana, na casa da Bia", inFamily: true, houseId: bia });

  await lib.leaveFamily(db, "bia");
  expect((await lib.getMyHouse(db, "bia"))!.id).toBe(bia);
  expect((await lib.getFamily(db, "ana"))!.houses.map((h) => h.id)).toEqual([ana]);
  const people = async (id: string) => (await lib.getPeople(db, id)).map((p) => [p.name, p.houseId, p.address]);
  expect(await people("bia")).toEqual([
    ["Mora com a Ana", null, "Rua A, 1"],
    ["Mora com a Bia", bia, ""],
  ]);
  expect(await people("ana")).toEqual([["Da Ana, na casa da Bia", null, "Rua B, 2"]]);
});

test("quem divide a casa leva uma cópia ao sair", async () => {
  await lib.setMyHouse(db, "ana", "", { name: "Casa", address: "Rua A, 1" });
  await makeFamily("ana", "bia");
  const id = (await lib.getMyHouse(db, "ana"))!.id;
  await lib.setMyHouse(db, "bia", id, { name: "", address: "" });
  await lib.leaveFamily(db, "bia");
  expect((await lib.getMyHouse(db, "ana"))!.id).toBe(id);
  const copy = (await lib.getMyHouse(db, "bia"))!;
  expect(copy).toMatchObject({ name: "Casa", address: "Rua A, 1" });
  expect(copy.id).not.toBe(id);
});

test("convite pelo e-mail: avisa a pessoa certa, que aceita ou recusa", async () => {
  await lib.createFamily(db, "ana", "Silva");
  await lib.setMyHouse(db, "bia", "", { name: "Casa da Bia", address: "" });
  await expect(lib.inviteByEmail(db, "ana", "ninguem@example.com")).rejects.toThrow("Ninguém tem conta");
  await expect(lib.inviteByEmail(db, "ana", "ana@example.com")).rejects.toThrow("já está na família");
  await expect(lib.inviteByEmail(db, "caio", "bia@example.com")).rejects.toThrow("Crie a família");
  await lib.inviteByEmail(db, "ana", " BIA@example.com ");
  await lib.inviteByEmail(db, "ana", "bia@example.com");
  const [notice, ...rest] = await lib.getFamilyInvites(db, "bia");
  expect(rest).toEqual([]);
  expect(notice).toMatchObject({ familyName: "Silva", fromName: "ana" });
  expect(await lib.getFamilyInvites(db, "caio")).toEqual([]);

  // Outra pessoa não aceita, não recusa e não cancela o convite.
  await expect(lib.answerFamilyInvite(db, "caio", notice!.id, true)).rejects.toThrow("cancelado");
  await lib.answerFamilyInvite(db, "caio", notice!.id, false);
  await lib.cancelFamilyInvite(db, "caio", notice!.id);
  await lib.answerFamilyInvite(db, "bia", notice!.id, true);
  const fam = (await lib.getFamily(db, "ana"))!;
  expect(fam.members.map((m) => m.id)).toEqual(["ana", "bia"]);
  expect(fam.houses.map((h) => h.name)).toEqual(["Casa da Bia"]);
  expect(await lib.getSentInvites(db, fam.id)).toEqual([]);

  await lib.inviteByEmail(db, "ana", "caio@example.com");
  await lib.answerFamilyInvite(db, "caio", (await lib.getFamilyInvites(db, "caio"))[0]!.id, false);
  expect(await lib.getFamily(db, "caio")).toBeNull();
  expect(await lib.getFamilyInvites(db, "caio")).toEqual([]);

  // Quem já tem família precisa sair antes, e o aviso continua lá.
  await lib.createFamily(db, "duda", "Souza");
  await lib.inviteByEmail(db, "ana", "duda@example.com");
  const id = (await lib.getFamilyInvites(db, "duda"))[0]!.id;
  await expect(lib.answerFamilyInvite(db, "duda", id, true)).rejects.toThrow("Saia dela");
  expect(await lib.getFamilyInvites(db, "duda")).toHaveLength(1);
});

test("outra família não vê nem mexe nas minhas casas", async () => {
  await lib.createFamily(db, "ana", "Silva");
  await lib.createFamily(db, "duda", "Souza");
  await lib.addHouse(db, "ana", { name: "Casa", address: "Rua Secreta" });
  const id = (await lib.getFamily(db, "ana"))!.houses[0]!.id;
  expect((await lib.getFamily(db, "duda"))!.houses).toEqual([]);
  await expect(lib.updateHouse(db, "duda", id, { name: "X", address: "" })).rejects.toThrow("não é da sua");
  await expect(lib.deleteHouse(db, "duda", id)).rejects.toThrow("não é da sua");
  await expect(lib.setMemberHouse(db, "duda", "duda", id)).rejects.toThrow("não é da sua");
  await expect(lib.setMemberHouse(db, "duda", "ana", "")).rejects.toThrow("não está na sua");
  await expect(lib.addPerson(db, "duda", { name: "Z", inFamily: true, houseId: id })).rejects.toThrow("não é da sua");
  await expect(lib.addHouse(db, "caio", { name: "X", address: "" })).rejects.toThrow("Crie a família");
});
