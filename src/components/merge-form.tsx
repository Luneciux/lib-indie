"use client";

import { useState, useTransition, type ReactNode } from "react";
import { mergeFamilies } from "@/app/actions";
import type { Comparison, MergeTarget } from "@/lib/merge";
import { Cover } from "./cover";

type Mark = "keep" | "add" | "same" | "drop";
const MARKS: Record<Mark, { sign: string; label: string }> = {
  keep: { sign: "", label: "já está lá" },
  add: { sign: "+", label: "entra" },
  same: { sign: "=", label: "vira um só" },
  drop: { sign: "−", label: "sai" },
};

/** Uma linha da comparação, com a marca do que acontece. */
function Line({ mark, children }: { mark: Mark; children: ReactNode }) {
  return (
    <li className={`diff ${mark}`}>
      <i aria-hidden>{MARKS[mark].sign}</i>
      <div>
        <span className="sr">{MARKS[mark].label}: </span>
        {children}
      </div>
    </li>
  );
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export function MergeForm({ plan, target }: { plan: Comparison; target: MergeTarget }) {
  const { to, from, me } = plan;
  const suggested = (all: { id: string; suggestion: string }[]) => Object.fromEntries(all.map((x) => [x.id, x.suggestion]));
  const [name, setName] = useState(to.name);
  const [houses, setHouses] = useState<Record<string, string>>(() => suggested(plan.houses));
  const [people, setPeople] = useState<Record<string, string>>(() => suggested(plan.people));
  const [self, setSelf] = useState(me.suggestion);
  const [drop, setDrop] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();

  const newHouses = plan.houses.filter((h) => !houses[h.id]).length;
  const newPeople = plan.people.filter((p) => !people[p.id]).length;
  const total = {
    houses: to.houses.length + newHouses,
    people: to.members.length + 1 + to.people.length + newPeople - (self ? 1 : 0),
    books: to.bookCount + plan.bookCount - drop.length,
  };

  const confirm = () =>
    start(async () => {
      const result = await mergeFamilies(target, { fromId: from.id, name, houses, people, me: self, books: drop });
      if (result?.error) setError(result.error);
    });

  return (
    <div className="merge">
      <ul className="diff-key" aria-hidden>
        {(["add", "same", "drop"] as const).map((m) => (
          <li key={m} className={`diff ${m}`}>
            <i>{MARKS[m].sign}</i> {MARKS[m].label}
          </li>
        ))}
      </ul>

      {plan.canRename && <section className="card">
        <h2>Nome da família</h2>
        <div className="chips wrap" role="group" aria-label="Sugestões de nome">
          {[...new Set([to.name, from.name, `${to.name} ${from.name}`])].map((n) => (
            <button key={n} type="button" aria-pressed={name === n} onClick={() => setName(n)}>
              {n}
            </button>
          ))}
        </div>
        <input value={name} maxLength={80} aria-label="Nome da família" onChange={(e) => setName(e.target.value)} />
      </section>}

      <section className="card">
        <h2>Casas</h2>
        <ul className="diffs">
          {to.houses.map((h) => (
            <Line key={h.id} mark={Object.values(houses).includes(h.id) ? "same" : "keep"}>
              <b>{h.name}</b>
              <small>{h.address || `De ${to.name}`}</small>
            </Line>
          ))}
          {plan.houses.map((h) => (
            <Line key={h.id} mark={houses[h.id] ? "drop" : "add"}>
              <b>{h.name}</b>
              <small>{h.isMine ? "A sua casa" : `De ${from.name}`}</small>
              {to.houses.length > 0 && (
                <select
                  aria-label={`${h.name} é a mesma casa que`}
                  value={houses[h.id]}
                  onChange={(e) => setHouses({ ...houses, [h.id]: e.target.value })}
                >
                  <option value="">É outra casa</option>
                  {to.houses.map((x) => (
                    <option key={x.id} value={x.id}>
                      É a mesma que {x.name}
                    </option>
                  ))}
                </select>
              )}
            </Line>
          ))}
        </ul>
      </section>

      <section className="card">
        <h2>Pessoas</h2>
        <ul className="diffs">
          {to.members.map((m) => (
            <Line key={m.id} mark={Object.values(people).includes(`user:${m.id}`) ? "same" : "keep"}>
              <b>{m.name}</b>
              <small>Tem conta</small>
            </Line>
          ))}
          <Line mark={self ? "same" : "add"}>
            <b>{me.name}</b>
            <small>Você</small>
            {to.people.length > 0 && (
              <select aria-label="Você já aparece lá como" value={self} onChange={(e) => setSelf(e.target.value)}>
                <option value="">Não apareço lá ainda</option>
                {to.people.map((p) => (
                  <option key={p.id} value={p.id}>
                    Sou {p.name}, sem conta
                  </option>
                ))}
              </select>
            )}
          </Line>
          {to.people.map((p) => (
            <Line key={p.id} mark={p.id === self ? "drop" : Object.values(people).includes(`person:${p.id}`) ? "same" : "keep"}>
              <b>{p.name}</b>
              <small>Sem conta</small>
            </Line>
          ))}
          {plan.people.map((p) => (
            <Line key={p.id} mark={people[p.id] ? "drop" : "add"}>
              <b>{p.name}</b>
              <small>Sem conta, de {from.name}</small>
              <select
                aria-label={`${p.name} é a mesma pessoa que`}
                value={people[p.id]}
                onChange={(e) => setPeople({ ...people, [p.id]: e.target.value })}
              >
                <option value="">É outra pessoa</option>
                {[...to.members.map((m) => [`user:${m.id}`, m.name]), ...to.people.map((x) => [`person:${x.id}`, x.name])].map(
                  ([value, label]) => (
                    <option key={value} value={value}>
                      É {label}
                    </option>
                  ),
                )}
              </select>
            </Line>
          ))}
        </ul>
      </section>

      <section className="card">
        <h2>Livros</h2>
        <ul className="diffs">
          <Line mark="keep">
            <b>{plural(to.bookCount, "livro", "livros")}</b>
            <small>De {to.name}</small>
          </Line>
          <Line mark="add">
            <b>{plural(plan.bookCount - drop.length, "livro seu", "livros seus")}</b>
            <small>Continuam sendo seus</small>
          </Line>
        </ul>
        {plan.repeated.length > 0 && (
          <>
            <p>
              {plural(plan.repeated.length, "livro aparece", "livros aparecem")} nos dois lados. Marque quando for o mesmo exemplar: o
              seu sai, e as notas, leituras e listas passam para o outro.
            </p>
            <ul className="diffs">
              {plan.repeated.map((b) => (
                <Line key={b.id} mark={drop.includes(b.id) ? "drop" : "add"}>
                  <label className="twin">
                    <input
                      type="checkbox"
                      checked={drop.includes(b.id)}
                      disabled={b.lent}
                      onChange={(e) => setDrop(e.target.checked ? [...drop, b.id] : drop.filter((id) => id !== b.id))}
                    />
                    <Cover title={b.title} author={b.author} url={b.coverUrl} />
                    <span>
                      <b>{b.title}</b>
                      <small>{b.lent ? "O seu está emprestado, então ficam os dois" : `É o mesmo exemplar de ${b.owner}`}</small>
                    </span>
                  </label>
                </Line>
              ))}
            </ul>
          </>
        )}
      </section>

      {plan.stay.length > 0 && (
        <p className="card">
          {plan.stay.map((m) => m.name).join(", ")} {plan.stay.length === 1 ? "continua" : "continuam"} em {from.name} e{" "}
          {plan.stay.length === 1 ? "recebe" : "recebem"} um convite para {to.name}. Cada pessoa decide por si.
        </p>
      )}

      <section className="card merge-result">
        <h2>Como fica</h2>
        <p>
          <b>{name.trim() || "Sem nome"}</b>, com {plural(total.houses, "casa", "casas")}, {plural(total.people, "pessoa", "pessoas")} e{" "}
          {plural(total.books, "livro", "livros")}.
        </p>
        <p className="hint">
          Todos passam a ver os livros, os empréstimos e os endereços uns dos outros.
          {plan.whole && ` A família ${from.name} deixa de existir.`} Não dá para desfazer.
        </p>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <button className="button main" disabled={pending || !name.trim()} onClick={confirm}>
          {pending ? "Juntando…" : "Juntar as famílias"}
        </button>
      </section>
    </div>
  );
}
