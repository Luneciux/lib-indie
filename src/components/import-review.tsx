"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { addScannedBooks } from "@/app/actions";
import type { FoundBook } from "@/lib/book-search";
import { nearOf, resolveNear, type Near } from "@/lib/near";
import { findSame, type OwnedBook } from "@/lib/owned";
import type { ImportedBook } from "@/lib/shelf-import";
import { groupWorks, titleKey } from "@/lib/title";
import { NearChoices, Versus } from "./near-choice";
import { Stepper } from "./stepper";
import { SwipeReview, type ReviewItem } from "./swipe-review";

type Item = ImportedBook &
  ReviewItem & {
    /** Quantas vezes apareceu na foto ou na lista. */
    times: number;
    copies: number;
    /** Já está em casa, e a pessoa disse que tem outra cópia. */
    again: boolean;
    /** Correção feita aqui no livro parecido que já está na estante. */
    fix?: { title: string; author: string };
  };

type Props = {
  books: ImportedBook[];
  owned: OwnedBook[];
  /** Passar um por um antes da lista inteira. */
  swipe?: boolean;
  empty?: string;
  /** Texto do botão que volta para o começo. */
  again: string;
  onRestart: () => void;
};

/** Quantos autores são procurados ao mesmo tempo. */
const AT_ONCE = 4;
const whose = (book: OwnedBook) => (book.isMine ? "" : `, de ${book.owner}`);

/** O mesmo livro repetido vira um só, e o que já está em casa vai para o fim. */
function start(books: ImportedBook[], owned: OwnedBook[]): Item[] {
  const items = groupWorks(books).map((same) => {
    const book = same.find((b) => b.author) ?? same[0]!;
    return { ...book, times: same.length, copies: 1, again: false, keep: true };
  });
  const has = (item: Item) => Boolean(findSame(item, owned));
  const fresh: Item[] = items.filter((i) => !has(i));
  return [...fresh.map((item, i) => ({ ...item, near: nearOf(item, owned, fresh.slice(0, i)) })), ...items.filter(has)];
}

/** Conferência antes de guardar. O que já está em casa só entra se a pessoa disser que tem outra cópia. */
export function ImportReview({ books, owned, swipe = false, empty, again, onRestart }: Props) {
  const [items, setItems] = useState(() => start(books, owned));
  const [fresh] = useState(() => items.filter((i) => !findSame(i, owned)).length);
  const [swiping, setSwiping] = useState(swipe && fresh > 0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [searching, setSearching] = useState(0);
  const started = useRef(false);

  const change = useCallback(
    (index: number, patch: Partial<Item>) => setItems((all) => all.map((item, i) => (i === index ? { ...item, ...patch } : item))),
    [],
  );

  /** Corrigir o título um por um pode achar um parecido, ou desfazer a dúvida. */
  const review = useCallback(
    (index: number, patch: Partial<ReviewItem>) =>
      setItems((all) =>
        all.map((item, i) => {
          if (i !== index) return item;
          const next = { ...item, ...patch };
          if (patch.title === undefined) return next;
          return { ...next, choice: undefined, near: findSame(next, owned) ? undefined : nearOf(next, owned, all.slice(0, i)) };
        }),
      ),
    [owned],
  );

  // Uma lista de títulos costuma vir sem os autores: o catálogo completa os que tiverem o mesmo título.
  useEffect(() => {
    if (swipe || started.current) return;
    started.current = true;
    const queue = items.flatMap((item, i) => (item.author || findSame(item, owned) ? [] : [{ i, title: item.title }]));
    setSearching(queue.length);
    const work = async () => {
      for (let next = queue.shift(); next; next = queue.shift()) {
        const { i, title } = next;
        try {
          const response = await fetch(`/api/search?q=${encodeURIComponent(title)}`);
          const { books: found = [] } = (await response.json()) as { books?: FoundBook[] };
          const match = found.find((b) => b.author && titleKey(b.title) === titleKey(title));
          if (match)
            setItems((all) =>
              all.map((item, at) =>
                at === i && item.title === title && !item.author ? { ...item, author: match.author, ...(match.coverUrl && { coverUrl: match.coverUrl }) } : item,
              ),
            );
        } catch {
          // Sem resposta, o autor fica em branco e pode ser escrito à mão.
        }
        setSearching((n) => n - 1);
      }
    };
    for (let i = 0; i < AT_ONCE; i++) void work();
  }, [items, owned, swipe]);

  if (swiping)
    return (
      <section className="scanner">
        <SwipeReview items={items.slice(0, fresh)} onChange={review} onDone={() => setSwiping(false)} />
      </section>
    );

  const { enters, fixes, open } = resolveNear(items);
  // Enquanto a pessoa decide entre dois parecidos, editar o título não tira a linha do lugar.
  const rows = items.map((item, index) => ({ item, index, same: item.near ? undefined : findSame(item, owned) }));
  const kept = rows.filter(({ item, index, same }) => item.title.trim() && (same ? item.again : enters[index])).map(({ item }) => item);
  const total = kept.reduce((sum, i) => sum + i.copies, 0);
  const have = rows.filter((r) => r.same);
  const doubts = rows.filter((r) => r.item.near);
  // O primeiro de um par sai daqui quando a pessoa fica com o segundo.
  const plain = rows.filter((r) => !r.same && !r.item.near && (enters[r.index] || !r.item.keep));

  const save = async () => {
    setSaving(true);
    setError("");
    const result = await addScannedBooks(
      kept.map(({ title, author, genre, themes, coverUrl, copies, again, near }) => ({
        ...{ title, author, genre, themes, coverUrl, copies },
        again: again || Boolean(near),
      })),
      fixes,
    );
    if (result?.error) {
      setError(result.error);
      setSaving(false);
    }
  };

  const doubt = ({ item, index }: (typeof rows)[number]) => {
    const near = item.near as Near;
    const home = "index" in near.from ? null : near.from;
    const fixing = item.choice === "fica" && home !== null;
    const { title, author } = fixing ? (item.fix ?? near) : item;
    const edit = (patch: { title?: string; author?: string }) =>
      change(index, fixing ? { fix: { title, author, ...patch } } : { ...patch, coverUrl: undefined });
    const chosen = item.keep ? item.choice : "fica";
    return (
      <li key={index} className="near">
        <div>
          <Versus near={near} book={item} />
          <NearChoices near={near} choice={chosen} onChoose={(choice) => change(index, { choice, keep: true })} />
          {(chosen === "ambos" || chosen === "troca" || (fixing && item.keep)) && (
            <>
              <small>{fixing ? "Se precisar, corrija o que está na estante:" : "Se precisar, corrija antes de guardar:"}</small>
              <input value={title} onChange={(e) => edit({ title: e.target.value })} aria-label="Título" />
              <input value={author} onChange={(e) => edit({ author: e.target.value })} aria-label="Autor" placeholder="Autor" />
            </>
          )}
          {chosen === "troca" && home && <small>O livro da estante passa a ter este título e autor. Capa, avaliações e empréstimos continuam.</small>}
          {home && !home.mine && (chosen === "troca" || item.fix) && <small>{home.owner} recebe um aviso e pode desfazer.</small>}
          {enters[index] && <Stepper label="Cópias" value={item.copies} onChange={(copies) => change(index, { copies })} />}
        </div>
      </li>
    );
  };

  const row = ({ item, index, same }: (typeof rows)[number]) => {
    const on = same ? item.again : item.keep;
    return (
      <li key={index} className={on ? "" : "off"}>
        <input
          type="checkbox"
          checked={on}
          onChange={(e) => change(index, same ? { again: e.target.checked } : { keep: e.target.checked })}
          aria-label={same ? `Tenho outra cópia de ${item.title}` : `Adicionar ${item.title}`}
        />
        <div>
          <input value={item.title} onChange={(e) => change(index, { title: e.target.value, coverUrl: undefined })} aria-label="Título" />
          <input value={item.author} onChange={(e) => change(index, { author: e.target.value, coverUrl: undefined })} aria-label="Autor" placeholder="Autor" />
          {same ? (
            <small>
              Já está na estante{whose(same)}. {on ? "Entra como outra cópia." : "Marque se você tem outra cópia."}
            </small>
          ) : (
            !item.sure && <small className="doubt">Difícil de ler, confira o título</small>
          )}
          {item.times > 1 && <small>Apareceu {item.times} vezes. Se são cópias diferentes, aumente o número.</small>}
          {on && <Stepper label={same ? "Cópias a mais" : "Cópias"} value={item.copies} onChange={(copies) => change(index, { copies })} />}
        </div>
      </li>
    );
  };

  return (
    <section className="scanner">
      {items.length === 0 ? (
        <p className="empty">{empty}</p>
      ) : (
        <>
          {open === 0 && <h2>{total === 0 ? "Nenhum livro novo para adicionar" : `${total} ${total === 1 ? "livro vai" : "livros vão"} para a estante`}</h2>}
          {doubts.length > 0 && (
            <>
              <h2>{doubts.length === 1 ? "Este se parece com outro" : `Estes ${doubts.length} se parecem com outros`}</h2>
              <p className="hint">Escolha qual fica.</p>
              <ul className="review">{doubts.map(doubt)}</ul>
            </>
          )}
          {doubts.length > 0 && plain.length > 0 && <h2>Os outros</h2>}
          {plain.length > 0 && <p className="hint">Desmarque o que não deve entrar.</p>}
          {searching > 0 && (
            <p className="hint" role="status">
              Procurando os autores, {searching === 1 ? "falta 1" : `faltam ${searching}`}…
            </p>
          )}
          <ul className="review">{plain.map(row)}</ul>
          {have.length > 0 && (
            <>
              <h2>{have.length === 1 ? "Este você já tem" : `Estes ${have.length} você já tem`}</h2>
              <p className="hint">Não entram de novo.</p>
              <ul className="review">{have.map(row)}</ul>
            </>
          )}
        </>
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {swipe && fresh > 0 && (
        <button className="link" onClick={() => setSwiping(true)}>
          Rever um por um
        </button>
      )}
      <button className="link" onClick={onRestart}>
        {again}
      </button>
      {items.length > 0 && (
        <button className={open > 0 ? "button main" : "button main sticky"} onClick={save} disabled={(!total && !fixes.length) || open > 0 || saving}>
          {saving
            ? "Guardando…"
            : open > 0
              ? `Escolha ${open === 1 ? "o parecido que falta" : `os ${open} parecidos que faltam`}`
              : total
                ? `Pôr ${total} ${total === 1 ? "livro" : "livros"} na estante`
                : "Salvar as correções"}
        </button>
      )}
    </section>
  );
}
