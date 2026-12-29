"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { askToJoin } from "@/app/actions";
import type { FoundUser } from "@/lib/library";
import { ActionForm } from "./action-form";
import { Avatar } from "./avatar";
import { PeopleSearch } from "./people-search";

/** O código do convite, de um link inteiro ou colado sozinho. */
const codeOf = (text: string) => (/convite\/([\w-]+)/.exec(text) ?? /^\s*([\w-]{16,})\s*$/.exec(text))?.[1];

/** Entra em uma família que já existe: pelo link que alguém mandou, ou pedindo para quem já usa o app. */
export function JoinForm() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [picked, setPicked] = useState<FoundUser | null>(null);

  const open = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const code = codeOf(String(new FormData(event.currentTarget).get("link") ?? ""));
    if (code) router.push(`/convite/${code}`);
    else setError("Esse não parece um link de convite. Copie a mensagem inteira e cole aqui.");
  };

  return (
    <>
      <section className="card">
        <h2>Tenho um link de convite</h2>
        <form className="form" onSubmit={open} onChange={() => setError("")}>
          <label>
            Link do convite
            <input name="link" required autoComplete="off" autoCapitalize="none" placeholder="Cole aqui" />
          </label>
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          <button className="button main">Abrir convite</button>
        </form>
      </section>
      <section className="card">
        <h2>Pedir para entrar</h2>
        {!picked ? (
          <>
            <p className="hint">Procure alguém da sua família que já usa o app.</p>
            <PeopleSearch label="Buscar alguém da sua família">
              {(_, found) => (
                <ul className="picks">
                  {found.map((p) => (
                    <li key={p.id}>
                      <button type="button" className="pick" onClick={() => setPicked(p)}>
                        <Avatar name={p.name} image={p.image} />
                        <span>
                          <b>{p.name}</b>
                          <small>{p.email}</small>
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </PeopleSearch>
          </>
        ) : (
          <Ask person={picked} back={() => setPicked(null)} />
        )}
      </section>
    </>
  );
}

function Ask({ person, back }: { person: FoundUser; back: () => void }) {
  return (
    <ActionForm
      action={async (previous, form) => {
        const result = await askToJoin(previous, form);
        if (!result.error) back();
        return result;
      }}
      submit="Enviar pedido"
      pendingLabel="Enviando…"
      hidden={{ personId: person.id }}
    >
      <button type="button" className="pick chosen" onClick={back}>
        <Avatar name={person.name} image={person.image} />
        <span>
          <b>{person.name}</b>
          <small>{person.email}</small>
        </span>
        <u>Trocar</u>
      </button>
      <label className="check">
        <input type="radio" name="where" value="junto" required />
        <span>
          Moramos na mesma casa
          <small>Você entra na casa e na família dela</small>
        </span>
      </label>
      <label className="check">
        <input type="radio" name="where" value="outra" />
        <span>
          Moro em outra casa
          <small>Você entra só na família, com a sua casa</small>
        </span>
      </label>
      <p className="hint">A pessoa vê o seu nome e o seu e-mail. Se ela aceitar, vocês passam a ver os livros, os empréstimos e os endereços da família.</p>
    </ActionForm>
  );
}
