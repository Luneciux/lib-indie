import Link from "next/link";
import { BookFinder } from "@/components/book-finder";
import { Screen } from "@/components/screen";
import { requireUser } from "@/lib/session";

export default async function Adicionar() {
  await requireUser("/adicionar");
  return (
    <Screen title="Adicionar">
      <Link href="/foto" className="photo-link">
        <b>Importar por foto</b>
        <span>Vários livros de uma vez, com a IA que você já usa</span>
      </Link>
      <h2>Ou procure um livro</h2>
      <BookFinder />
    </Screen>
  );
}
