import Link from "next/link";
import { notFound } from "next/navigation";
import { addToList, deleteList, renameList } from "@/app/actions";
import { ActionForm } from "@/components/action-form";
import { Cover } from "@/components/cover";
import { ListPicker } from "@/components/list-picker";
import { Screen } from "@/components/screen";
import { Dots, Sheet } from "@/components/sheet";
import { WishTile } from "@/components/wish-tile";
import { getDb } from "@/db";
import { getSources } from "@/lib/list-sources";
import { getListView } from "@/lib/list-view";
import { requireUser } from "@/lib/session";

const EMPTY: Record<string, string> = {
  "quero-ler": "Toque no marcador de qualquer livro, seu, de um amigo ou das sugestões, e ele aparece aqui.",
  "estou-lendo": "Escolha na estante o que você está lendo.",
  "ja-li": "Escolha na estante o que você já leu.",
};
const NOTES: Record<string, string> = {
  "quero-ler": "Quem é da sua família ou seu amigo no app também vê esta lista.",
  "estou-lendo": "Terminou um livro? Abra ele e toque em Terminei.",
  "ja-li": "Seus amigos também veem o que você leu.",
};

/** Uma lista pronta ou criada pela pessoa: as capas, e no menu editar e adicionar. */
export default async function Lista({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ ver?: string }> }) {
  const [{ id }, { ver }] = await Promise.all([params, searchParams]);
  const user = await requireUser(ver === "avaliar" ? `/listas/${id}?ver=avaliar` : `/listas/${id}`);
  const list = await getListView(getDb(), user.id, id);
  if (!list) notFound();
  const base = `/listas/${id}`;
  const count = list.books.length;
  const waiting = list.books.filter((b) => b.state === "avaliar");
  const reviewed = list.books.filter((b) => b.state === "avaliado");
  const view = ver === "avaliar" || ver === "avaliados" ? ver : "";
  const shown = view === "avaliar" ? waiting : view === "avaliados" ? reviewed : list.books;
  const empty = !count && !list.others.length && id !== "quero-ler";
  return (
    <Screen
      block
      title={list.name}
      tagline={`${count} ${count === 1 ? "livro" : "livros"}${waiting.length ? `, ${waiting.length} para avaliar` : ""}`}
      back="/listas"
      menu={
        <Sheet
          title={list.name}
          trigger={<Dots />}
          triggerLabel="Opções da lista"
          items={[
            ...(count ? [{ label: "Editar", hint: "Tirar livros desta lista", href: `${base}/editar` }] : []),
            ...(list.others.length ? [{ label: "Adicionar livros", hint: "Vários de uma vez, da estante", href: `${base}/adicionar` }] : []),
            ...(id === "ja-li" && count ? [{ label: "Retrospectiva", hint: "O que você leu, pronto para os stories", href: "/retrospectiva" }] : []),
            ...(list.own
              ? [
                  {
                    label: "Mudar o nome",
                    panel: (
                      <ActionForm action={renameList} submit="Salvar" hidden={{ listId: id }}>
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
                        <ActionForm action={deleteList} submit="Apagar lista" tone="danger" hidden={{ listId: id }} />
                      </>
                    ),
                  },
                ]
              : []),
          ]}
        />
      }
    >
      {id === "ja-li" && count > 0 && (
        <nav className="chips wrap" aria-label="Quais livros mostrar">
          {[
            { value: "", label: "Todos", many: count },
            { value: "avaliar", label: "Falta avaliar", many: waiting.length },
            { value: "avaliados", label: "Avaliados", many: reviewed.length },
          ].map((v) => (
            <Link key={v.value} href={v.value ? `${base}?ver=${v.value}` : base} replace scroll={false} aria-current={v.value === view ? "page" : undefined}>
              {v.label} <small>{v.many}</small>
            </Link>
          ))}
        </nav>
      )}
      {view === "avaliar" && shown.length > 0 && <p className="hint">Toque em um livro para avaliar.</p>}
      {shown.length > 0 ? (
        <ul className="shelf">
          {shown.map((b) => (
            <li key={b.id}>
              {id === "quero-ler" ? (
                <WishTile book={{ key: b.id, title: b.title, author: b.author, coverUrl: b.coverUrl, href: b.href ?? undefined }} />
              ) : (
                <Link href={view === "avaliar" ? `${b.href}/avaliar` : b.href!} className="tile">
                  <Cover title={b.title} author={b.author} url={b.coverUrl} />
                  <span className="caption">{b.title}</span>
                </Link>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="empty">{count ? "Nenhum livro por aqui." : empty ? "Adicione livros à estante para montar a lista." : (EMPTY[id] ?? "Escolha na estante os livros desta lista.")}</p>
      )}
      {empty ? (
        <Link href="/adicionar" className="button main">
          Adicionar um livro
        </Link>
      ) : count ? (
        list.others.length > 0 && (
          <Link href={`${base}/adicionar`} className="button main">
            Adicionar livros
          </Link>
        )
      ) : list.others.length > 0 ? (
        <ListPicker add={addToList.bind(null, id)} books={list.others} sources={await getSources(getDb(), user.id, list.others, id)} all={id === "ja-li"} />
      ) : (
        <Link href="/buscar" className="button main">
          Procurar um livro
        </Link>
      )}
      {count > 0 && NOTES[id] && <p className="hint">{NOTES[id]}</p>}
    </Screen>
  );
}
