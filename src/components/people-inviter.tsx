"use client";

import { useState, useTransition } from "react";
import { askFriend, inviteToFamily } from "@/app/actions";
import { Avatar } from "./avatar";
import { InviteButton } from "./invite-button";
import { PeopleSearch, relationLabel } from "./people-search";

/** Acha quem tem conta e convida. Quem ainda não tem recebe um link. */
export function PeopleInviter({ family }: { family?: { id: string; members: string[] } }) {
  const [sent, setSent] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();

  const invite = (id: string) =>
    start(async () => {
      const result = await (family ? inviteToFamily(family.id, id) : askFriend(id));
      setError(result.error ?? "");
      if (!result.error) setSent((all) => [...all, id]);
    });

  return (
    <>
      <PeopleSearch label={family ? "Buscar quem convidar para a família" : "Buscar amigos"}>
        {(_, found) => (
          <ul className="picks">
            {found.map((p) => {
              const already = family ? family.members.includes(p.id) : p.relation === "amigo";
              return (
                <li key={p.id} className="pick">
                  <Avatar name={p.name} image={p.image} />
                  <span>
                    <b>{p.name}</b>
                    <small>{already ? relationLabel(p) : p.email}</small>
                  </span>
                  {!already && (
                    <button
                      type="button"
                      className={`button small ${sent.includes(p.id) ? "quiet" : "main"}`}
                      disabled={pending || sent.includes(p.id)}
                      onClick={() => invite(p.id)}
                    >
                      {sent.includes(p.id) ? "Enviado" : family ? "Convidar" : "Pedir"}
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
          ? "O convite aparece no sino da pessoa. Ela entra trazendo a própria casa."
          : "O pedido aparece no sino da pessoa. Amigos veem a estante um do outro."}
      </p>
      <InviteButton kind={family ? "familia" : "amigo"} familyId={family?.id} label="Ainda não tem conta? Criar link" />
    </>
  );
}
