import Link from "next/link";

/** As partes de um livro: ele, o que a família escreveu sobre ele e o que eu fiz com ele. */
export function BookTabs({ bookId, current, count }: { bookId: string; current: "livro" | "resenhas" | "historico"; count: number }) {
  return (
    <nav className="segments" aria-label="Partes do livro">
      <Link href={`/livro/${bookId}`} aria-current={current === "livro" ? "page" : undefined}>
        O livro
      </Link>
      <Link href={`/livro/${bookId}/resenhas`} aria-current={current === "resenhas" ? "page" : undefined}>
        Resenhas{count > 0 && ` (${count})`}
      </Link>
      <Link href={`/livro/${bookId}/historico`} aria-current={current === "historico" ? "page" : undefined}>
        Histórico
      </Link>
    </nav>
  );
}
