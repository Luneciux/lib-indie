import Link from "next/link";
import { BookFinder } from "@/components/book-finder";
import { Screen } from "@/components/screen";
import { requireUser } from "@/lib/session";

export default async function Adicionar() {
  await requireUser("/adicionar");
  return (
    <Screen tone="coral" title="Adicionar" tagline="Um livro por vez ou a prateleira inteira">
      <BookFinder />
      <Link href="/foto" className="card photo-link">
        <b>Importar por foto</b>
        <span>Vários livros de uma vez, com a IA que você já usa</span>
      </Link>
    </Screen>
  );
}
