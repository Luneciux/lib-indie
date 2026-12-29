"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useLayoutEffect, useState } from "react";

const TABS = [
  { href: "/", label: "Início", icon: "M5 4v16M10 4v16M14.5 5l4 15" },
  { href: "/buscar", label: "Buscar", icon: "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14M16 16l5 5" },
  { href: "/adicionar", label: "Adicionar", icon: "M12 5v14M5 12h14" },
  { href: "/emprestados", label: "Emprestados", icon: "M4 8h15l-4-4M20 16H5l4 4" },
  { href: "/familia", label: "Família", icon: "M12 8a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5M5.5 21a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5M18.5 21a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5M12 8v4M5.5 16v-4h13v4" },
  { href: "/perfil", label: "Perfil", icon: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8M4.5 20.5a7.5 7.5 0 0 1 15 0" },
];

/** Quem usa só como catálogo não tem família: as listas ficam no lugar. */
const LISTS = { href: "/listas", label: "Listas", icon: "M4 6h.01M4 12h.01M4 18h.01M9 6h11M9 12h11M9 18h11" };
const SOLO = TABS.map((tab) => (tab.href === "/familia" ? LISTS : tab));

const KEY = "solo";
const useSyncEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

const isIn = (path: string, href: string) => path === href || (href !== "/" && path.startsWith(`${href}/`));

/** Sem solo, a tela ainda está carregando: vale o que este aparelho viu por último. */
export function Nav({ solo }: { solo?: boolean }) {
  const path = usePathname();
  const [last, setLast] = useState(false);
  useSyncEffect(() => {
    try {
      if (solo === undefined) setLast(localStorage.getItem(KEY) === "sim");
      else if (solo) localStorage.setItem(KEY, "sim");
      else localStorage.removeItem(KEY);
    } catch {
      // Sem armazenamento, a aba só muda quando a tela chega.
    }
  }, [solo]);
  return (
    <nav className="tabs" aria-label="Principal">
      {(solo ?? last ? SOLO : TABS).map((tab) => (
        <Link key={tab.href} href={tab.href} aria-current={isIn(path, tab.href) ? "page" : undefined}>
          <svg viewBox="0 0 24 24" aria-hidden>
            <path d={tab.icon} />
          </svg>
          <span>{tab.label}</span>
        </Link>
      ))}
    </nav>
  );
}
