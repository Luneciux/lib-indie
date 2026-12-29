import Link from "next/link";
import { notFound } from "next/navigation";
import { addToList, deleteList, renameList } from "@/app/actions";
import { ActionForm } from "@/components/action-form";
import { Cover } from "@/components/cover";
import { ListPicker } from "@/components/list-picker";
import { Screen } from "@/components/screen";
import { Dots, Sheet } from "@/components/sheet";
import { getDb } from "@/db";
import { getShelf } from "@/lib/library";
import { getSources } from "@/lib/list-sources";
import { getLists } from "@/lib/lists";
import { requireUser } from "@/lib/session";
import { groupWorks } from "@/lib/title";

export default async function Lista({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser(`/listas/${id}`);
  const [lists, shelf] = await Promise.all([getLists(getDb(), user.id), getShelf(getDb(), user.id)]);
  const list = lists.find((l) => l.id === id);
  if (!list) notFound();
  const inside = new Set(list.bookIds);
  const others = groupWorks(shelf.filter((b) => !inside.has(b.id))).map((copies) => {
    const { id, title, author } = copies[0]!;
    return { id, title, author, coverUrl: copies.find((c) => c.coverUrl)?.coverUrl ?? null };
  });
  const sources = await getSources(getDb(), user.id, others, list.id);

  return (
    <Screen
      block
      title={list.name}
      tagline={`${list.books.length} ${list.books.length === 1 ? "livro" : "livros"}`}
      back="/listas"
      menu={
        <Sheet
          title={list.name}
          trigger={<Dots />}
          triggerLabel="Opções da lista"
          items={[
            {
              label: "Mudar o nome",
              panel: (
                <ActionForm action={renameList} submit="Salvar" hidden={{ listId: list.id }}>
                  <label>
                    Nome da lista
                    <input name="name" defaultValue={list.name} required maxLength={80} />
                  </label>
                </ActionForm>
              ),
            },
            {
              label: "Apagar lista",
              danger: true,
              panel: (
                <>
                  <p>Os livros continuam na estante.</p>
                  <ActionForm action={deleteList} submit="Apagar lista" tone="danger" hidden={{ listId: list.id }} />
                </>
              ),
            },
          ]}
        />
      }
    >
      <ul className="shelf">
        {list.books.map((b) => (
          <li key={b.id}>
            <Link href={`/livro/${b.id}`} aria-label={b.title}>
              <Cover title={b.title} author={b.author} url={b.coverUrl} />
              <span className="caption">{b.title}</span>
            </Link>
          </li>
        ))}
      </ul>
      {shelf.length === 0 ? (
        <p className="empty">Adicione livros à estante para montar a lista.</p>
      ) : (
        <ListPicker
          add={addToList.bind(null, list.id)}
          startOpen={list.books.length === 0}
          books={others}
          sources={sources}
        />
      )}
      {list.books.length > 0 && <p className="hint">Para tirar um livro, abra ele e toque em Listas no menu.</p>}
    </Screen>
  );
}
