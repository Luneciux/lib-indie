import { notFound } from "next/navigation";
import { Cover } from "@/components/cover";
import { Screen } from "@/components/screen";
import { getDb } from "@/db";
import { getFriendShelf } from "@/lib/library";
import { requireUser } from "@/lib/session";

export default async function Amigo({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser(`/amigo/${id}`);
  const shelf = await getFriendShelf(getDb(), user.id, id);
  if (!shelf) notFound();
  return (
    <Screen tone="pink" title={`Estante de ${shelf.friend.name}`} back="/familia">
      {shelf.books.length === 0 && <p className="empty">Ainda não tem livros aqui.</p>}
      <ul className="shelf">
        {shelf.books.map((b) => (
          <li key={b.id}>
            <span className={b.lent ? "away" : undefined}>
              <Cover title={b.title} author={b.author} url={b.coverUrl} />
              {b.lent && <span className="tag">emprestado</span>}
              <span className="caption">{b.title}</span>
            </span>
          </li>
        ))}
      </ul>
    </Screen>
  );
}
