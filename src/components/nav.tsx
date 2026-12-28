"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  { href: "/", label: "Estante", icon: "M5 4v16M10 4v16M14.5 5l4 15" },
  { href: "/emprestados", label: "Emprestados", icon: "M4 8h15l-4-4M20 16H5l4 4" },
  { href: "/adicionar", label: "Adicionar", icon: "M12 5v14M5 12h14" },
  { href: "/listas", label: "Listas", icon: "M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01" },
  { href: "/pessoas", label: "Pessoas", icon: "M12 11.5a4 4 0 1 0 0-8 4 4 0 0 0 0 8M4.5 20.5c0-4 3.3-6 7.5-6s7.5 2 7.5 6" },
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
