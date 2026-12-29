import Link from "next/link";

/** As duas partes de um livro: ele, e o que a família escreveu sobre ele. */
export function BookTabs({ bookId, current, count }: { bookId: string; current: "livro" | "resenhas"; count: number }) {
  return (
    <nav className="segments" aria-label="Partes do livro">
      <Link href={`/livro/${bookId}`} aria-current={current === "livro" ? "page" : undefined}>
        O livro
      </Link>
      <Link href={`/livro/${bookId}/resenhas`} aria-current={current === "resenhas" ? "page" : undefined}>
        Resenhas{count > 0 && ` (${count})`}
      </Link>
    </nav>
  );
}
