import { notFound } from "next/navigation";
import { addToList } from "@/app/actions";
import { ListPicker } from "@/components/list-picker";
import { Screen } from "@/components/screen";
import { getDb } from "@/db";
import { getSources } from "@/lib/list-sources";
import { getListView } from "@/lib/list-view";
import { requireUser } from "@/lib/session";

/** Põe vários livros da estante em uma lista de uma vez. */
export default async function AdicionarNaLista({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser(`/listas/${id}/adicionar`);
  const list = await getListView(getDb(), user.id, id);
  if (!list) notFound();
  return (
    <Screen block title={list.name} tagline="Escolha os livros que entram na lista." back={`/listas/${id}`}>
      <ListPicker back={`/listas/${id}`} add={addToList.bind(null, id)} books={list.others} sources={await getSources(getDb(), user.id, list.others, id)} all={id === "ja-li"} askCounts={id === "ja-li"} />
    </Screen>
  );
}
