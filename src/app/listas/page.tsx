import Link from "next/link";
import { createList } from "@/app/actions";
import { ActionForm } from "@/components/action-form";
import { Cover } from "@/components/cover";
import { Screen } from "@/components/screen";
import { getDb } from "@/db";
import { getLists } from "@/lib/lists";
import { requireUser } from "@/lib/session";

export default async function Listas() {
  const user = await requireUser("/listas");
  const lists = await getLists(getDb(), user.id);
  return (
    <Screen tone="lilac" back="/" title="Listas" tagline="Junte livros do seu jeito. Só você vê as suas listas.">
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
