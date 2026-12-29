"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { clockKey } from "@/lib/focus-clock";

/** Leva ao modo concentração e avisa quando ficou uma leitura aberta. */
export function FocusLink({ me }: { me: string }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    try {
      setOpen(localStorage.getItem(clockKey(me)) !== null);
    } catch {
      // Sem acesso ao armazenamento, o botão só não avisa.
    }
  }, [me]);
  return (
    <Link href="/leitura/foco" className="button quiet">
      {open ? "Voltar à leitura" : "Concentração"}
    </Link>
  );
}
