import Link from "next/link";
import { removeFamilyLink } from "@/app/actions";
import { ActionForm } from "@/components/action-form";
import { Cover } from "@/components/cover";
import { FriendMap } from "@/components/friend-map";
import { Notices } from "@/components/notices";
import { PeopleInviter } from "@/components/people-inviter";
import { Recommended } from "@/components/recommended";
import { Screen } from "@/components/screen";
import { Dots, Sheet } from "@/components/sheet";
import { getDb } from "@/db";
import { friendsOfMine, getLinkedFamilies } from "@/lib/family-links";
import { getFriendMap } from "@/lib/friend-map";
import { getFamilies, getNotices } from "@/lib/library";
import { friendShelf, recommendations } from "@/lib/recommendations";
import { requireUser } from "@/lib/session";

/** Famílias amigas e amigos, para olhar a estante deles e pegar recomendações. */
export default async function Amigos({ searchParams }: { searchParams: Promise<{ familia?: string | string[] }> }) {
  const { familia } = await searchParams;
  const user = await requireUser("/amigos");
  const db = getDb();
  const [groups, linked, families, notices] = await Promise.all([
    friendsOfMine(db, user.id),
    getLinkedFamilies(db, user.id),
    getFamilies(db, user.id),
    getNotices(db, user.id),
  ]);
  const [shelves, recommended, map] = await Promise.all([
    Promise.all(groups.map((g) => friendShelf(db, user.id, g))),
    recommendations(db, user.id, groups),
    getFriendMap(db, user.id, typeof familia === "string" ? familia : undefined),
  ]);

  return (
    <Screen block title="Famílias amigas" tagline="Perto ou longe, veja o que elas leram e gostaram">
      <Notices notices={{ ...notices, families: [], friends: [], houses: [] }} />
      {map.families.length > 1 && groups.length > 0 && (
        <nav className="chips" aria-label="Família no meio do mapa">
          {map.families.map((f) => (
            <Link key={f.id} href={`/amigos?familia=${f.id}`} replace scroll={false} aria-current={f.id === map.center ? "true" : undefined}>
              {f.name}
            </Link>
          ))}
        </nav>
      )}
      {groups.length > 0 && <FriendMap key={map.center} planets={map.planets} />}
      <Recommended books={recommended} />
      {groups.length === 0 ? (
        <p className="empty">Quando uma família amiga aceitar o seu pedido, a estante e as notas dela aparecem aqui.</p>
      ) : (
        <ul className="friend-grid">
          {groups.map((g, i) => {
            const books = shelves[i]!;
            const rated = books.filter((b) => b.score !== null).length;
            const through = (linked.find((f) => f.id === g.id)?.through ?? []).filter((f) => f.members.find((m) => m.id === user.id)?.role !== "membro");
            return (
              <li key={`${g.kind}:${g.id}`} className="card friend-card">
                <Link href={`/amigos/${g.id}`}>
                  <span className="fan">
                    {books.slice(0, 3).map((b) => (
                      <Cover key={b.id} title={b.title} author={b.author} url={b.coverUrl} />
                    ))}
                  </span>
                  <span>
                    <b>{g.kind === "familia" ? `Família ${g.name}` : g.name}</b>
                    <small>{[g.kind === "amigo" && "Amigo", g.city].filter(Boolean).join(", ")}</small>
                    <small>
                      {books.length} {books.length === 1 ? "livro" : "livros"}, {rated} com nota
                    </small>
                  </span>
                </Link>
                {through.length > 0 && (
                  <Sheet title={`Família ${g.name}`} trigger={<Dots />} triggerLabel={`Opções da família ${g.name}`}>
                    <p>As duas famílias deixam de ver a estante e as notas uma da outra.</p>
                    {through.map((f) => (
                      <ActionForm
                        key={f.id}
                        action={removeFamilyLink}
                        submit={through.length > 1 ? `Desfazer com ${f.name}` : "Desfazer a amizade"}
                        tone="danger"
                        hidden={{ familyId: f.id, otherId: g.id }}
                      />
                    ))}
                  </Sheet>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {families.length === 0 ? (
        <Link href="/familia" className="button main">
          Criar a minha família primeiro
        </Link>
      ) : (
        families.filter((f) => f.members.find((m) => m.id === user.id)?.role !== "membro").map((f) => (
          <Sheet
            key={f.id}
            title={`Família amiga da ${f.name}`}
            trigger={families.length > 1 ? `Adicionar amiga da ${f.name}` : "Adicionar família amiga"}
            triggerClass="button main"
          >
            <p>Vocês veem os livros e as notas uma da outra. Casas, endereços e com quem está cada livro não aparecem.</p>
            <PeopleInviter link={{ id: f.id, members: f.members.map((m) => m.id) }} />
          </Sheet>
        ))
      )}
    </Screen>
  );
}
