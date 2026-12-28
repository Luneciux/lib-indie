import Link from "next/link";
import { BookFinder } from "@/components/book-finder";
import { Screen } from "@/components/screen";
import { requireUser } from "@/lib/session";

export default async function Adicionar() {
  await requireUser("/adicionar");
  return (
    <Screen title="Adicionar">
      <Link href="/foto" className="photo-link">
        <b>Fotografar a estante</b>
        <span>Vários livros de uma vez, lidos pela lombada</span>
      </Link>
      <h2>Ou procure um livro</h2>
      <BookFinder />
    </Screen>
  );
}
