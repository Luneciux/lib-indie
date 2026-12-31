import Link from "next/link";
import { BuyReel } from "@/components/buy-reel";
import { Discover } from "@/components/discover";
import { Screen } from "@/components/screen";
import { getDb } from "@/db";
import { getReadShelf } from "@/lib/reading";
import { requireUser } from "@/lib/session";
import { getWishes, getWishList } from "@/lib/wishes";

/** Achar um livro que não está na estante e guardar em Quero ler. */
export default async function Descobrir({ searchParams }: { searchParams: Promise<{ q?: string | string[] }> }) {
  const { q } = await searchParams;
  const user = await requireUser(typeof q === "string" ? `/descobrir?q=${encodeURIComponent(q)}` : "/descobrir");
  const [shelf, saved, list] = await Promise.all([getReadShelf(getDb(), user.id), getWishes(getDb(), [user.id]), getWishList(getDb(), user.id)]);
  const wanted = saved.map(({ title, author }) => ({ title, author }));
  return (
    <Screen block back="/listas/quero-ler" title="Descobrir" tagline="Um livro citou outro? Ache aqui e guarde para ler depois, mesmo sem ter.">
      <Discover shelf={shelf.map(({ id, title, author, read }) => ({ id, title, author, read }))} wanted={wanted}>
        <Link href="/listas/quero-ler" className="card photo-link titles-link">
          <b>Quero ler</b>
          <span>{list.length === 0 ? "Nada guardado ainda" : list.length === 1 ? "1 livro guardado" : `${list.length} livros guardados`}</span>
        </Link>
      </Discover>
      <BuyReel grid wanted={wanted} />
    </Screen>
  );
}
