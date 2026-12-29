"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { clockKey } from "@/lib/focus-clock";

/** Leva ao modo concentração e avisa quando ficou uma leitura aberta. */
export function FocusLink({ me, bookId }: { me: string; bookId?: string }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    try {
      setOpen(localStorage.getItem(clockKey(me)) !== null);
    } catch {
      // Sem acesso ao armazenamento, o botão só não avisa.
    }
  }, [me]);
  return (
    <Link href={bookId && !open ? `/leitura/foco?livro=${bookId}` : "/leitura/foco"} className="button quiet">
      {open ? "Voltar à leitura" : "Ler com timer"}
    </Link>
  );
}
