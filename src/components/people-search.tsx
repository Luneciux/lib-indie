"use client";

import { useEffect, useState, type ReactNode } from "react";
import type { FoundUser } from "@/lib/library";

const RELATION = { familia: "Já é da sua família", amigo: "Já é seu amigo" };

export const relationLabel = (person: FoundUser) => (person.relation ? RELATION[person.relation] : person.email);

/** Campo de busca de pessoas com conta. Quem usa decide como mostrar cada uma. */
export function PeopleSearch({
  label,
  placeholder = "Nome ou e-mail",
  children,
}: {
  label: string;
  placeholder?: string;
  children: (query: string, found: FoundUser[]) => ReactNode;
}) {
  const [query, setQuery] = useState("");
  const [found, setFound] = useState<FoundUser[]>([]);
  const [status, setStatus] = useState<"" | "busy" | "done" | "error">("");
  const text = query.trim();

  useEffect(() => {
    setFound([]);
    if (text.length < 2) return setStatus("");
    setStatus("busy");
    const request = new AbortController();
    // Espera a pessoa parar de digitar.
    const timer = setTimeout(() => {
      fetch(`/api/pessoas?q=${encodeURIComponent(text)}`, { signal: request.signal })
        .then((response) => (response.ok ? response.json() : Promise.reject(new Error())))
        .then((data: { people: FoundUser[] }) => {
          setFound(data.people);
          setStatus("done");
        })
        .catch(() => !request.signal.aborted && setStatus("error"));
    }, 250);
    return () => {
      clearTimeout(timer);
      request.abort();
    };
  }, [text]);

  return (
    <div className="people-search">
      <input
        className="search"
        type="search"
        aria-label={label}
        placeholder={placeholder}
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        autoComplete="off"
        autoCapitalize="none"
        maxLength={254}
      />
      {children(text, found)}
      <p className="hint" role="status">
        {status === "busy" && "Procurando…"}
        {status === "error" && "Não deu para buscar agora. Tente de novo."}
        {status === "done" && !found.length && "Ninguém com conta por esse nome ou e-mail."}
      </p>
    </div>
  );
}
