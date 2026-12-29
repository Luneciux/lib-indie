"use client";

import { useEffect, useRef, useState } from "react";
import { findIsbns, findMissingInfo } from "@/app/actions";

/** Procura sozinho as capas e os gêneros que faltam, e depois o ISBN pela capa, alguns livros por vez. Cada livro é procurado uma vez só. */
export function InfoHunter({ missing, isbns }: { missing: number; isbns: number }) {
  const running = useRef(false);
  const [active, setActive] = useState(false);

  useEffect(() => {
    if ((!missing && !isbns) || running.current) return;
    running.current = true;
    setActive(true);
    const work = async () => {
      try {
        if (missing) while ((await findMissingInfo()).left > 0);
        // Capa nova também traz ISBN. Isto corre em silêncio: nada na tela inicial muda com ele.
        while ((await findIsbns()).left > 0);
      } catch {
        // Sem conexão: tenta de novo na próxima visita.
      }
      setActive(false);
    };
    void work();
  }, [missing, isbns]);

  return active && missing > 0 ? (
    <p className="hint" role="status">
      Procurando capas e gêneros, {missing === 1 ? "falta 1" : `faltam ${missing}`}…
    </p>
  ) : null;
}
