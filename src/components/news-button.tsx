"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { idOf, NEWS } from "@/lib/news";

const KEY = "novidades";
const markSeen = () => {
  try {
    localStorage.setItem(KEY, JSON.stringify(NEWS.map(idOf)));
  } catch {
    // Continua contando na próxima visita.
  }
};

/** Leva para a página de novidades e conta as que a pessoa ainda não viu neste aparelho. */
export function NewsButton({ bible }: { bible: boolean }) {
  const [fresh, setFresh] = useState(0);
  useEffect(() => {
    try {
      const saved = localStorage.getItem(KEY);
      // Para quem acabou de chegar tudo é novo: só conta o que vier depois.
      if (!saved) return markSeen();
      const seen = JSON.parse(saved) as string[];
      setFresh(NEWS.filter((n) => (bible || !n.bible) && !seen.includes(idOf(n))).length);
    } catch {
      // Sem acesso ao armazenamento, o botão só não conta as novas.
    }
  }, [bible]);
  return (
    <Link href="/novidades" className="button quiet news-button" onClick={markSeen}>
      Ver novidades
      {fresh > 0 && <b className="pill">{fresh === 1 ? "1 nova" : `${fresh} novas`}</b>}
    </Link>
  );
}
