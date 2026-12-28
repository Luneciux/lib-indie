import Link from "next/link";
import { BookFinder } from "@/components/book-finder";
import { Screen } from "@/components/screen";
import { getDb } from "@/db";
import { getHomeBooks } from "@/lib/copies";
import { requireUser } from "@/lib/session";

export default async function Adicionar() {
  const user = await requireUser("/adicionar");
  return (
    <Screen block title="Adicionar" tagline="Um livro por vez ou a prateleira inteira">
      <BookFinder owned={await getHomeBooks(getDb(), user.id)} />
      <Link href="/adicionar/lista" className="card photo-link titles-link">
        <b>Colar uma lista de títulos</b>
        <span>Um por linha. O que você já tem não entra de novo</span>
      </Link>
      <Link href="/foto" className="card photo-link">
        <b>Importar por foto</b>
        <span>Vários livros de uma vez, com a IA que você já usa</span>
      </Link>
    </Screen>
  );
}
