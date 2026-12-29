"use client";

import { useState, useTransition } from "react";
import { inviteHouse } from "@/app/actions";
import type { FoundHouse } from "@/lib/library";
import { HouseIcon } from "./family-graph";
import { useSearch } from "./people-search";

/** Acha uma casa que já está no app e pede ao responsável para ela entrar na família. */
export function HouseFinder({ familyId }: { familyId: string }) {
  const [query, setQuery] = useState("");
  const { found, status } = useSearch<FoundHouse>(query, (text) => `/api/casas?familia=${familyId}&q=${encodeURIComponent(text)}`);
  const [sent, setSent] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();

  const invite = (id: string) =>
    start(async () => {
      const result = await inviteHouse(familyId, id);
      setError(result.error ?? "");
      if (!result.error) setSent((all) => [...all, id]);
    });

  return (
    <div className="people-search">
      <input
        className="search"
        type="search"
        aria-label="Procurar uma casa que já está no app"
        placeholder="Nome da casa ou do responsável"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        autoComplete="off"
        autoCapitalize="none"
        maxLength={254}
      />
      <ul className="picks">
        {found.map((h) => {
          const done = sent.includes(h.id);
          return (
            <li key={h.id} className="pick">
              <HouseIcon />
              <span>
                <b>{h.name}</b>
                <small>
                  {h.status === "dentro" ? "Já está nesta família" : h.status === "convidada" && !done ? "Convite esperando resposta" : `${h.ownerName}, ${h.ownerEmail}`}
                </small>
              </span>
              {(!h.status || done) && (
                <button type="button" className={`button small ${done ? "quiet" : "main"}`} disabled={pending || done} onClick={() => invite(h.id)}>
                  {done ? "Enviado" : "Convidar"}
                </button>
              )}
            </li>
          );
        })}
      </ul>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <p className="hint" role="status">
        {status === "" && "O responsável recebe o convite no sino. Se aceitar, a casa entra na família, e quem mora com ele também é convidado."}
        {status === "busy" && "Procurando…"}
        {status === "error" && "Não deu para buscar agora. Tente de novo."}
        {status === "done" && !found.length && "Nenhuma casa com esse nome nem com esse responsável."}
      </p>
    </div>
  );
}
