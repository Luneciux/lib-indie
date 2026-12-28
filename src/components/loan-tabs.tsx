import Link from "next/link";

export function LoanTabs({ current }: { current: "agora" | "historico" }) {
  return (
    <nav className="segments" aria-label="Empréstimos">
      <Link href="/emprestados" aria-current={current === "agora" ? "page" : undefined}>
        Agora
      </Link>
      <Link href="/emprestados/historico" aria-current={current === "historico" ? "page" : undefined}>
        Histórico
      </Link>
    </nav>
  );
}
