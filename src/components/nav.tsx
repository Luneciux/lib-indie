"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  { href: "/", label: "Estante", icon: "M4 4v16M9 4v16M13.5 5l4.5 14.5M2 20h20" },
  { href: "/emprestados", label: "Emprestados", icon: "M4 8h14l-4-4M20 16H6l4 4" },
  { href: "/adicionar", label: "Adicionar", icon: "M12 5v14M5 12h14" },
  { href: "/pessoas", label: "Pessoas", icon: "M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7M2.5 20c0-4 3-6 6.500-6s6.500 2 6.500 6M16 4.500a3.500 3.500 0 0 1 0 6.200M18 14.500c2.200.8 3.500 2.600 3.500 5.500" },
];

export function Nav() {
  const path = usePathname();
  return (
    <nav className="tabs" aria-label="Principal">
      {TABS.map((tab) => (
        <Link key={tab.href} href={tab.href} aria-current={path === tab.href ? "page" : undefined}>
          <svg viewBox="0 0 24 24" aria-hidden>
            <path d={tab.icon} />
          </svg>
          {tab.label}
        </Link>
      ))}
    </nav>
  );
}
