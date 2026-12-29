"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { formatDay } from "@/lib/dates";
import { idOf, NEWS, SHOWN } from "@/lib/news";

const KEY = "novidades";

/** O que chegou de novo no app. Fechado, conta as que a pessoa ainda não viu neste aparelho. */
export function NewsPanel({ bible }: { bible: boolean }) {
  const news = NEWS.filter((n) => bible || !n.bible).slice(0, SHOWN);
  const [fresh, setFresh] = useState<string[]>([]);
  useEffect(() => {
    try {
      const seen = JSON.parse(localStorage.getItem(KEY) ?? "[]") as string[];
      setFresh(news.map(idOf).filter((id) => !seen.includes(id)));
    } catch {
      // Sem acesso ao armazenamento, o painel só não conta as novas.
    }
  }, [bible]);
  const seen = () => {
    try {
      localStorage.setItem(KEY, JSON.stringify(NEWS.map(idOf)));
    } catch {
      // Continua contando na próxima visita.
    }
  };
  return (
    <details className="card news" onToggle={(e) => (e.currentTarget.open ? seen() : setFresh([]))}>
      <summary>
        <h2>Novidades</h2>
        {fresh.length > 0 && <b className="pill">{fresh.length === 1 ? "1 nova" : `${fresh.length} novas`}</b>}
        <svg viewBox="0 0 24 24" aria-hidden>
          <path d="M6 9l6 6 6-6" />
        </svg>
      </summary>
      <ul>
        {news.map((n) => (
          <li key={idOf(n)} className={fresh.includes(idOf(n)) ? "fresh" : undefined}>
            <b>{n.title}</b>
            <span>{n.text}</span>
            <small>
              {formatDay(n.day)}
              {n.href && <Link href={n.href}>Abrir</Link>}
            </small>
          </li>
        ))}
      </ul>
      <Link href="/novidades" className="button quiet">
        Tudo o que o app faz
      </Link>
    </details>
  );
}
