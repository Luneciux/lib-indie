import { notFound } from "next/navigation";
import { removeFromList } from "@/app/actions";
import { ListEditor } from "@/components/list-editor";
import { Screen } from "@/components/screen";
import { getDb } from "@/db";
import { getListView } from "@/lib/list-view";
import { requireUser } from "@/lib/session";

const NOTES: Record<string, string> = {
  "estou-lendo": "O livro sai da lista sem contar como lido.",
  "ja-li": "Tirar daqui apaga o registro da leitura. Livro que você avaliou fica: para tirar, apague antes a avaliação na página dele.",
};

/** Tira vários livros de uma lista de uma vez. */
export default async function EditarLista({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser(`/listas/${id}/editar`);
  const list = await getListView(getDb(), user.id, id);
  if (!list) notFound();
  return (
    <Screen block title={list.name} tagline="Toque nos livros que você quer tirar da lista." back={`/listas/${id}`}>
      {NOTES[id] && <p className="hint">{NOTES[id]}</p>}
      <ListEditor back={`/listas/${id}`} books={list.books.map((b) => ({ id: b.id, title: b.title, author: b.author, coverUrl: b.coverUrl, locked: b.state === "avaliado" }))} remove={removeFromList.bind(null, id)} />
    </Screen>
  );
}
