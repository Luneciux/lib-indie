import Link from "next/link";
import { removeFamilyLink, removeViewer } from "@/app/actions";
import { ActionForm } from "@/components/action-form";
import { Cover } from "@/components/cover";
import { FamilyTabs } from "@/components/family-tabs";
import { FriendMap } from "@/components/friend-map";
import { Notices } from "@/components/notices";
import { PeopleInviter } from "@/components/people-inviter";
import { Recommended } from "@/components/recommended";
import { Screen } from "@/components/screen";
import { Dots, Sheet } from "@/components/sheet";
import { ViewerList } from "@/components/viewer-list";
import { getDb } from "@/db";
import { friendsOfMine, getLinkedFamilies, getViewers } from "@/lib/family-links";
import { getFriendMap } from "@/lib/friend-map";
import { getFamilies, getNotices } from "@/lib/library";
import { friendShelf, recommendations } from "@/lib/recommendations";
import { requireUser } from "@/lib/session";

/** Famílias amigas e amigos, para olhar a estante deles e pegar recomendações. */
export default async function Amigos() {
  const user = await requireUser("/amigos");
  const db = getDb();
  const [groups, linked, families, notices] = await Promise.all([
    friendsOfMine(db, user.id),
    getLinkedFamilies(db, user.id),
    getFamilies(db, user.id),
    getNotices(db, user.id),
  ]);
  // Só o dono chama quem vê a família de fora.
  const owned = families.filter((f) => f.members.find((m) => m.id === user.id)?.role === "dono");
  const [shelves, recommended, map, viewers] = await Promise.all([
    Promise.all(groups.map((g) => friendShelf(db, user.id, g))),
    recommendations(db, user.id, groups),
    getFriendMap(db, user.id),
    Promise.all(owned.map((f) => getViewers(db, user.id, f.id))),
  ]);

  return (
    <Screen block title="Famílias amigas" tagline="Você não faz parte, mas pode ver o que elas leram e gostaram">
      <FamilyTabs families={families} current="amigas" />
      <Notices notices={{ ...notices, families: [], friends: [], houses: [] }} />
      {groups.length > 0 && <FriendMap planets={map} />}
      <Recommended books={recommended} />
      {groups.length === 0 ? (
        <p className="empty">Quando o dono de uma família chamar você para ver, os livros e as notas dela aparecem aqui. Peça para os seus amigos de outra cidade.</p>
      ) : (
        <ul className="friend-grid">
          {groups.map((g, i) => {
            const books = shelves[i]!;
            const rated = books.filter((b) => b.score !== null).length;
            const seen = linked.find((f) => f.id === g.id);
            const through = (seen?.through ?? []).filter((f) => f.members.find((m) => m.id === user.id)?.role !== "membro");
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
                {(through.length > 0 || seen?.viewer) && (
                  <Sheet title={`Família ${g.name}`} trigger={<Dots />} triggerLabel={`Opções da família ${g.name}`}>
                    {seen?.viewer && (
                      <>
                        <p>Para ver de novo, o dono precisa chamar você outra vez.</p>
                        <ActionForm action={removeViewer} submit="Deixar de ver esta família" tone="danger" hidden={{ familyId: g.id }} />
                      </>
                    )}
                    {through.length > 0 && <p>As duas famílias estão ligadas. Se desfizer, uma deixa de ver a estante e as notas da outra.</p>}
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
      {owned.map((f, i) => (
        <Sheet
          key={f.id}
          title={`Quem vê a família ${f.name}`}
          trigger={owned.length > 1 ? `Chamar alguém para ver a ${f.name}` : "Chamar alguém para ver a minha família"}
          triggerClass="button quiet"
        >
          <p>A pessoa vê os livros, as notas e o que cada um quer ler. Não entra na família nem vê casas, endereços e empréstimos.</p>
          <ViewerList familyId={f.id} viewers={viewers[i]!} owner />
          <PeopleInviter viewers={{ id: f.id, members: f.members.map((m) => m.id), invited: viewers[i]!.map((v) => v.id) }} />
        </Sheet>
      ))}
    </Screen>
  );
}
