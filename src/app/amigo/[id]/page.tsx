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
    <Screen title={`Estante de ${shelf.friend.name}`} back="/pessoas">
      {shelf.books.length === 0 && <p className="empty">Ainda não tem livros aqui.</p>}
      <ul className="shelf">
        {shelf.books.map((b) => (
          <li key={b.id}>
            {b.lent ? (
              <span className="gap">
                <b>{b.title}</b>
                <span className="tag">emprestado</span>
              </span>
            ) : (
              <span role="img" aria-label={`${b.title}, ${b.author}`}>
                <Cover title={b.title} author={b.author} url={b.coverUrl} />
              </span>
            )}
          </li>
        ))}
      </ul>
    </Screen>
  );
}
