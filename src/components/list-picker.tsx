"use client";

import { useState, useTransition } from "react";
import type { Source } from "@/lib/list-sources";
import { titleKey } from "@/lib/title";
import { Cover } from "./cover";
import { MetricsNote, metricsQuestion } from "./mark-read";
import { useGoBack } from "./way-back";

type Item = { id: string; title: string; author: string; coverUrl: string | null };

type Props = {
  books: Item[];
  /** As minhas outras listas que têm algum destes livros. */
  sources: Source[];
  /** A tela da lista, quando a escolha tem uma tela só dela. */
  back?: string;
  /** Dá para marcar a estante toda de uma vez. */
  all?: boolean;
  /** Já li: antes de salvar, pergunta se as leituras entram nas métricas. */
  askCounts?: boolean;
  /** Põe os escolhidos na lista. */
  add: (bookIds: string[], counts?: boolean) => Promise<{ error?: string }>;
};

/** Escolhe vários livros da estante para pôr na lista de uma vez. */
export function ListPicker({ books, sources, back, all, askCounts, add }: Props) {
  const leave = useGoBack(back ?? "");
  const [query, setQuery] = useState("");
  /** Vazio: a estante toda. */
  const [view, setView] = useState("");
  /** Na ordem em que foram escolhidos. */
  const [chosen, setChosen] = useState<ReadonlySet<string>>(new Set());
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();

  if (!books.length) return <p className="empty">Todos os livros da estante já estão nesta lista.</p>;

  const wanted = titleKey(query);
  const views = [
    { id: "", name: "Toda a estante", bookIds: books.map((b) => b.id) },
    ...(chosen.size ? [{ id: "selecionados", name: "Selecionados", bookIds: [...chosen] }] : []),
    ...sources,
  ];
  const current = views.find((v) => v.id === view) ?? views[0]!;
  const inView = new Set(current.bookIds);
  const matches = (b: Item) => inView.has(b.id) && titleKey(b.title + b.author).includes(wanted);
  // Os escolhidos vêm primeiro.
  const picked = [...chosen].flatMap((id) => books.find((b) => b.id === id && matches(b)) ?? []);
  const rest = books.filter((b) => !chosen.has(b.id) && matches(b));
  const fromList = current.id !== "" && current.id !== "selecionados";
  const toggle = (id: string) => {
    const next = new Set(chosen);
    if (!next.delete(id)) next.add(id);
    setChosen(next);
  };
  const toggleAll = () => {
    const next = new Set(chosen);
    if (rest.length) for (const b of rest) next.add(b.id);
    else for (const b of picked) next.delete(b.id);
    setChosen(next);
  };
  const row = (b: Item) => (
    <li key={b.id}>
      <label className="row">
        <Cover title={b.title} author={b.author} url={b.coverUrl} />
        <span>
          <b>{b.title}</b>
          <small>{b.author}</small>
        </span>
        <input type="checkbox" checked={chosen.has(b.id)} onChange={() => toggle(b.id)} />
      </label>
    </li>
  );
  const save = (counts?: boolean) =>
    start(async () => {
      const result = await add([...chosen], counts);
      if (result.error) return setError(result.error);
      setAsking(false);
      setChosen(new Set());
      setQuery("");
      setView("");
      if (back) leave();
    });

  if (asking)
    return (
      <section className="card form">
        <h2>{metricsQuestion(chosen.size)}</h2>
        <MetricsNote many={chosen.size} />
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <div className="choices">
          <button type="button" className="button main" disabled={pending} onClick={() => save(false)}>
            {pending ? "Salvando…" : "Não, só marcar"}
          </button>
          <button type="button" className="button quiet" disabled={pending} onClick={() => save(true)}>
            Sim, contar
          </button>
        </div>
        <p className="hint">Dá para mudar depois, no menu de cada livro.</p>
        <button type="button" className="button quiet small" disabled={pending} onClick={() => setAsking(false)}>
          Voltar para a escolha
        </button>
      </section>
    );

  return (
    <section className="chooser">
      <input
        className="search"
        type="search"
        placeholder="Buscar na estante"
        aria-label="Buscar na estante"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      {views.length > 1 && (
        <div className="chips" role="group" aria-label="De qual lista">
          {views.map((v) => (
            <button key={v.id} type="button" aria-pressed={v.id === current.id} onClick={() => setView(v.id)}>
              {v.name} <small>{v.bookIds.length}</small>
            </button>
          ))}
        </div>
      )}
      {picked.length + rest.length === 0 && <p className="empty">Nenhum livro com esse nome{current.id && " aqui"}.</p>}
      {(fromList || all) && picked.length + rest.length > 1 && (
        <button type="button" className="button quiet toggle-all" onClick={toggleAll}>
          {rest.length ? "Marcar todos" : "Desmarcar todos"}{fromList && " desta lista"}
        </button>
      )}
      <ul className="rows">
        {picked.length > 0 && rest.length > 0 && <li className="divider">Selecionados</li>}
        {picked.map(row)}
        {picked.length > 0 && rest.length > 0 && <li className="divider">{current.name}</li>}
        {rest.map(row)}
      </ul>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <div className="pair sticky">
        {back && (
          <button className="button quiet" onClick={leave}>
            Cancelar
          </button>
        )}
        <button className="button main" onClick={() => (askCounts ? setAsking(true) : save())} disabled={!chosen.size || pending}>
          {pending ? "Salvando…" : `Adicionar ${chosen.size || ""}`}
        </button>
      </div>
    </section>
  );
}
