"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  { href: "/", label: "Início", icon: "M5 4v16M10 4v16M14.5 5l4 15" },
  { href: "/buscar", label: "Buscar", icon: "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14M16 16l5 5" },
  { href: "/adicionar", label: "Adicionar", icon: "M12 5v14M5 12h14" },
  { href: "/emprestados", label: "Emprestados", icon: "M4 8h15l-4-4M20 16H5l4 4" },
  { href: "/familia", label: "Família", icon: "M12 8a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5M5.5 21a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5M18.5 21a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5M12 8v4M5.5 16v-4h13v4" },
  { href: "/perfil", label: "Perfil", icon: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8M4.5 20.5a7.5 7.5 0 0 1 15 0" },
];

const isIn = (path: string, href: string) => path === href || (href !== "/" && path.startsWith(`${href}/`));

export function Nav() {
  const path = usePathname();
  return (
    <nav className="tabs" aria-label="Principal">
      {TABS.map((tab) => (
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
