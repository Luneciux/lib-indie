"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { saveYear } from "@/app/actions";
import { titleKey } from "@/lib/title";
import { Cover } from "./cover";

type Item = { id: string; title: string; author: string; coverUrl: string | null; read: boolean; unsure: boolean; inYear: boolean };

/** Toca nas capas do que leu no ano, e salva tudo junto. */
export function YearPicker({ year, books }: { year: number; books: Item[] }) {
  const router = useRouter();
  const [picked, setPicked] = useState<ReadonlySet<string>>(() => new Set(books.filter((b) => b.inYear).map((b) => b.id)));
  const [query, setQuery] = useState("");
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const wanted = titleKey(query);
  const found = books.filter((b) => titleKey(b.title + b.author).includes(wanted));
  const groups = [
    { name: "Já li", books: found.filter((b) => b.read), hint: "" },
    { name: "Ainda não marcados como lidos", books: found.filter((b) => !b.read), hint: "Escolher um destes também marca como lido. Ele entra na retrospectiva, mas não nas badges." },
  ];

  const flip = (id: string) => {
    const next = new Set(picked);
    if (!next.delete(id)) next.add(id);
    setPicked(next);
  };
  const save = () =>
    start(async () => {
      const result = await saveYear(year, [...picked]).catch(() => ({ error: "Não deu para salvar. Confira a internet e tente de novo." }));
      if (result.error) return setError(result.error);
      try {
        // O que a pessoa tinha tirado das imagens e agora disse que leu volta para elas.
        const off = JSON.parse(localStorage.getItem("retro-livros") ?? "{}") as Record<string, boolean>;
        for (const id of picked) if (off[id] === false) delete off[id];
        localStorage.setItem("retro-livros", JSON.stringify(off));
      } catch {
        // Sem armazenamento, não há nada a desfazer.
      }
      router.push("/retrospectiva");
    });

  return (
    <section className="year-picker">
      <input className="search" type="search" placeholder="Título ou autor" aria-label="Buscar na estante" value={query} onChange={(e) => setQuery(e.target.value)} />
      {!found.length && <p className="empty">Nenhum livro com esse nome.</p>}
      {groups.map(
        (g) =>
          g.books.length > 0 && (
            <section key={g.name} className="group">
              <h2>
                {g.name} <small>{g.books.length}</small>
              </h2>
              {g.hint && <p className="hint">{g.hint}</p>}
              <ul className="shelf">
                {g.books.map((b) => (
                  <li key={b.id}>
                    <button type="button" className="year-book" aria-pressed={picked.has(b.id)} aria-label={`${b.title}, ${b.author}`} disabled={pending} onClick={() => flip(b.id)}>
                      <Cover title={b.title} author={b.author} url={b.coverUrl} />
                      <i aria-hidden>
                        <svg viewBox="0 0 24 24">
                          <path d="M5 12.5l4.5 4.5L19 7.5" />
                        </svg>
                      </i>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ),
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <div className="pair sticky">
        <button type="button" className="button main" disabled={pending} onClick={save}>
          {pending ? "Salvando…" : picked.size ? `Salvar ${picked.size} de ${year}` : `Não li nenhum em ${year}`}
        </button>
      </div>
    </section>
  );
}
