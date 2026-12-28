"use client";

import { useEffect, useRef, useState } from "react";
import { findMissingInfo } from "@/app/actions";

/** Procura sozinho as capas e os gêneros que faltam, alguns livros por vez. Cada livro é procurado uma vez só. */
export function InfoHunter({ missing }: { missing: number }) {
  const running = useRef(false);
  const [active, setActive] = useState(false);

  useEffect(() => {
    if (!missing || running.current) return;
    running.current = true;
    setActive(true);
    const work = async () => {
      try {
        while ((await findMissingInfo()).left > 0);
      } catch {
        // Sem conexão: tenta de novo na próxima visita.
      }
      setActive(false);
    };
    void work();
  }, [missing]);

  return active && missing > 0 ? (
    <p className="hint" role="status">
      Procurando capas e gêneros, {missing === 1 ? "falta 1" : `faltam ${missing}`}…
    </p>
  ) : null;
}
