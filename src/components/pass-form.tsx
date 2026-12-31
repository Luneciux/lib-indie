"use client";

import Link from "next/link";
import { useState } from "react";
import { passBook } from "@/app/actions";
import type { NewOwner } from "@/lib/pass-book";
import { titleKey } from "@/lib/title";
import { ActionForm } from "./action-form";
import { Avatar } from "./avatar";

type Props = {
  bookId: string;
  people: NewOwner[];
  /** Com quem o livro está agora, se não está em casa. */
  holder: { id: string | null; name: string } | null;
  hasNotes: boolean;
};

/** Primeiro de quem é o livro. Depois, se ele ainda está comigo. */
export function PassForm({ bookId, people, holder, hasNotes }: Props) {
  const [picked, setPicked] = useState<NewOwner | null>(null);
  const [query, setQuery] = useState("");

  if (!picked)
    return (
      <>
        <p>De quem é este livro? Ele sai da sua estante e vai para a dessa pessoa.</p>
        {people.length > 6 && (
          <input className="search" type="search" aria-label="De quem é o livro" placeholder="Nome" value={query} onChange={(e) => setQuery(e.target.value)} autoComplete="off" />
        )}
        <ul className="picks">
          {people
            .filter((p) => titleKey(p.name).includes(titleKey(query)))
            .map((p) => (
              <li key={p.id}>
                <button type="button" className="pick" onClick={() => setPicked(p)}>
                  <Avatar name={p.name} image={p.image} tone="account" />
                  <span>
                    <b>{p.name}</b>
                    <small>{p.note}</small>
                  </span>
                </button>
              </li>
            ))}
        </ul>
        <p className="hint">
          Não achou a pessoa? Ela precisa ter conta e ser da sua família ou sua amiga no app. <Link href="/amigos">Adicionar em Amigos</Link>
        </p>
      </>
    );

  const first = picked.name.split(" ")[0];
  return (
    <ActionForm action={passBook} submit={`Passar para ${picked.name}`} pendingLabel="Passando…" hidden={{ bookId, toUserId: picked.id }}>
      <button type="button" className="pick chosen" onClick={() => setPicked(null)}>
        <Avatar name={picked.name} image={picked.image} tone="account" />
        <span>
          <b>{picked.name}</b>
          <small>{picked.note}</small>
        </span>
        <u>Trocar</u>
      </button>
      {!holder && !picked.housemate && (
        <label className="check">
          <input type="checkbox" name="withMe" defaultChecked />
          <span>
            O livro ainda está comigo
            <small>Fica como emprestado para você, no prazo de {first}</small>
          </span>
        </label>
      )}
      {holder && <p className="hint">{holder.id === picked.id ? `O livro já está com ${first}, então o empréstimo termina.` : `O livro continua emprestado para ${holder.name}.`}</p>}
      <p className="hint">
        {first} recebe um aviso e pode devolver a você se não for o dono.{hasNotes && " As anotações do livro vão junto."}
      </p>
      {!picked.sees && (
        <p className="doubt">
          Você não vê a estante de {first}. A página deste livro deixa de abrir para você, e a sua leitura e a sua avaliação dele somem das suas listas.
        </p>
      )}
    </ActionForm>
  );
}
