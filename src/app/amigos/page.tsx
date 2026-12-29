import Link from "next/link";
import { cancelFriendRequest, removeFriend } from "@/app/actions";
import { ActionForm } from "@/components/action-form";
import { Cover } from "@/components/cover";
import { FamilyTabs } from "@/components/family-tabs";
import { FriendMap } from "@/components/friend-map";
import { Notices } from "@/components/notices";
import { PeopleInviter } from "@/components/people-inviter";
import { Screen } from "@/components/screen";
import { Dots, Sheet } from "@/components/sheet";
import { getDb } from "@/db";
import { getFriendBooks, getFriendMap } from "@/lib/friends";
import { getFamilies, getNotices, getSentFriendRequests } from "@/lib/library";
import { requireUser } from "@/lib/session";

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** Os amigos de fora da família, com o que cada um leu, quer ler e tem. */
export default async function Amigos() {
  const user = await requireUser("/amigos");
  const db = getDb();
  const [friends, families, notices, asked] = await Promise.all([
    getFriendBooks(db, user.id),
    getFamilies(db, user.id),
    getNotices(db, user.id),
    getSentFriendRequests(db, user.id),
  ]);
  const map = await getFriendMap(db, user.id, friends);

  return (
    <Screen block title="Amigos" tagline="Veja o que eles leram, querem ler e têm">
      <FamilyTabs families={families} current="amigos" />
      <Notices notices={{ ...notices, families: [], houses: [], requests: [], asks: [] }} />
      {map.length > 1 && <FriendMap planets={map} />}
      {friends.length === 0 ? (
        <p className="empty">Adicione alguém de fora da família para ver o que essa pessoa lê e pedir um livro emprestado.</p>
      ) : (
        <ul className="friend-grid">
          {friends.map((f) => (
            <li key={f.id} className="card friend-card">
              <Link href={`/amigos/${f.id}`}>
                <span className="fan">
                  {[...new Map([...f.read, ...f.has].map((b) => [b.key, b])).values()].slice(0, 3).map((b) => (
                    <Cover key={b.key} title={b.title} author={b.author} url={b.coverUrl} />
                  ))}
                </span>
                <span>
                  <b>{f.name}</b>
                  <small>Leu {count(f.read.length, "livro", "livros")}</small>
                  <small>Tem {count(f.has.length, "livro", "livros")}</small>
                </span>
              </Link>
              <Sheet title={f.name} trigger={<Dots />} triggerLabel={`Opções de ${f.name}`}>
                <p>Vocês deixam de ver os livros um do outro. Quem está com livro emprestado continua com ele.</p>
                <ActionForm action={removeFriend} submit={`Remover ${f.name}`} tone="danger" hidden={{ friendId: f.id }} />
              </Sheet>
            </li>
          ))}
        </ul>
      )}
      <Sheet title="Adicionar amigo" trigger="Adicionar amigo" triggerClass="button main">
        <PeopleInviter />
      </Sheet>
      {asked.length > 0 && (
        <section className="card">
          <h2>Pedidos sem resposta</h2>
          <ul className="people">
            {asked.map((a) => (
              <li key={a.id}>
                <span className="who">{a.name}</span>
                <ActionForm action={cancelFriendRequest} submit="Cancelar" pendingLabel="Cancelando…" tone="quiet" hidden={{ toId: a.id }} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </Screen>
  );
}
