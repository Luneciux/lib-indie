"use client";

import { useEffect, useRef, useState } from "react";
import { findMissingCovers } from "@/app/actions";

/** Procura sozinho as capas que faltam, alguns livros por vez. Cada livro é procurado uma vez só. */
export function CoverHunter({ missing }: { missing: number }) {
  const running = useRef(false);
  const [active, setActive] = useState(false);

  useEffect(() => {
    if (!missing || running.current) return;
    running.current = true;
    setActive(true);
    const work = async () => {
      try {
        while ((await findMissingCovers()).left > 0);
      } catch {
        // Sem conexão: tenta de novo na próxima visita.
      }
      setActive(false);
    };
    void work();
  }, [missing]);

  return active && missing > 0 ? (
    <p className="hint" role="status">
      Procurando capas, {missing === 1 ? "falta 1" : `faltam ${missing}`}…
    </p>
  ) : null;
}
