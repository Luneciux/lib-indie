"use client";

import { useState, useTransition } from "react";
import { askFriend, inviteToFamily, inviteToHouse } from "@/app/actions";
import { Avatar } from "./avatar";
import { InviteButton } from "./invite-button";
import { PeopleSearch, relationLabel } from "./people-search";

type Props = {
  family?: { id: string; members: string[]; invited: string[] };
  house?: { members: string[]; invited: string[] };
};

/** Acha quem tem conta e convida. Quem ainda não tem recebe um link. */
export function PeopleInviter({ family, house }: Props) {
  const [sent, setSent] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();

  /** Já tem um convite sem resposta. */
  const waits = (id: string) => (family ?? house)?.invited.includes(id) ?? false;
  const inside = (family ?? house)?.members;

  const invite = (id: string) =>
    start(async () => {
      const result = await (family ? inviteToFamily(family.id, id) : house ? inviteToHouse(id) : askFriend(id));
      setError(result.error ?? "");
      if (!result.error) setSent((all) => [...all, id]);
    });

  return (
    <>
      <PeopleSearch label={family ? "Buscar quem convidar para a família" : house ? "Buscar quem mora com você" : "Buscar amigos"}>
        {(_, found) => (
          <ul className="picks">
            {found.map((p) => {
              const already = inside ? inside.includes(p.id) : p.relation === "amigo";
              return (
                <li key={p.id} className="pick">
                  <Avatar name={p.name} image={p.image} />
                  <span>
                    <b>{p.name}</b>
                    <small>{already ? (house ? "Já mora com você" : relationLabel(p)) : waits(p.id) ? "Convite esperando resposta" : p.email}</small>
                  </span>
                  {!already && !waits(p.id) && (
                    <button
                      type="button"
                      className={`button small ${sent.includes(p.id) ? "quiet" : "main"}`}
                      disabled={pending || sent.includes(p.id)}
                      onClick={() => invite(p.id)}
                    >
                      {sent.includes(p.id) ? "Enviado" : family || house ? "Convidar" : "Pedir"}
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </PeopleSearch>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <p className="hint">
        {family
          ? "O convite aparece no sino da pessoa. Ela entra trazendo a própria casa. Se mora com você, convide pela sua casa, em Convidar quem mora aqui."
          : house
            ? "O convite aparece no sino da pessoa. Ao aceitar, ela passa a morar aqui e entra nas suas famílias."
            : "O pedido aparece no sino da pessoa. Amigos veem o que o outro leu, quer ler e tem, e podem pedir um livro emprestado."}
      </p>
      <InviteButton kind={family ? "familia" : house ? "casa" : "amigo"} familyId={family?.id} label="Ainda não tem conta? Criar link" />
    </>
  );
}
