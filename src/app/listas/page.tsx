import Link from "next/link";
import { createList } from "@/app/actions";
import { ActionForm } from "@/components/action-form";
import { Cover } from "@/components/cover";
import { Screen } from "@/components/screen";
import { getDb } from "@/db";
import { getLists } from "@/lib/lists";
import { getReadShelf } from "@/lib/reading";
import { requireUser } from "@/lib/session";
import { getWishList } from "@/lib/wishes";

export default async function Listas() {
  const user = await requireUser("/listas");
  const [own, wishes, shelf] = await Promise.all([
    getLists(getDb(), user.id),
    getWishList(getDb(), user.id),
    getReadShelf(getDb(), user.id),
  ]);
  // As duas primeiras já vêm prontas: o que foi salvo no marcador e o que já foi lido.
  const lists = [
    { id: "quero-ler", name: "Quero ler", books: wishes.map((w) => ({ ...w, id: w.key })) },
    { id: "ja-li", name: "Já li", books: shelf.filter((b) => b.read) },
    ...own,
  ];
  return (
    <Screen block back="/" title="Listas" tagline="O que você salva no marcador vai para Quero ler. As listas que você cria, só você vê.">
      <ul className="lists">
        {lists.map((l) => (
          <li key={l.id}>
            <Link href={`/listas/${l.id}`} className="card">
              <span className="fan" aria-hidden>
                {l.books.slice(0, 4).map((b) => (
                  <Cover key={b.id} title={b.title} author={b.author} url={b.coverUrl} />
                ))}
              </span>
              <span>
                <b>{l.name}</b>
                <small>
                  {l.books.length} {l.books.length === 1 ? "livro" : "livros"}
                </small>
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <section className="card">
        <h2>Nova lista</h2>
        <ActionForm action={createList} submit="Criar lista">
          <label>
            Nome da lista
            <input name="name" required maxLength={80} placeholder="Para ler nas férias" autoComplete="off" />
          </label>
        </ActionForm>
      </section>
    </Screen>
  );
}
