import Link from "next/link";
import { Cover } from "@/components/cover";
import { MoreList } from "@/components/more-list";
import { Screen } from "@/components/screen";
import { getDb } from "@/db";
import { getGoals } from "@/lib/goals";
import { getReadShelf } from "@/lib/reading";
import { requireUser } from "@/lib/session";

export const metadata = { title: "Quiz" };

/** De qual livro é o quiz: os que já li e as trilhas que têm capítulo lido. */
export default async function Quizzes() {
  const user = await requireUser("/leitura/quiz");
  const [goals, shelf] = await Promise.all([getGoals(getDb(), user.id), getReadShelf(getDb(), user.id)]);
  const trails = goals.filter((g) => g.chapters > 0 && g.done > 0);
  const read = shelf.filter((b) => b.read).sort((a, b) => b.finishedAt - a.finishedAt);
  const row = (href: string, book: { title: string; author: string; coverUrl: string | null }, hint: string) => (
    <Link href={href} className="row">
      <Cover title={book.title} author={book.author} url={book.coverUrl} />
      <span>
        <b>{book.title}</b>
        <small>{hint}</small>
      </span>
    </Link>
  );
  return (
    <Screen block back="/" title="Quiz" tagline="Cinco perguntas para ver o que ficou da leitura">
      {trails.length > 0 && (
        <section className="group">
          <h2>Por capítulo</h2>
          <ul className="rows">
            {trails.map((g) => (
              <li key={g.bookId}>{row(`/leitura/quiz/${g.bookId}?capitulo=${g.done}`, g, `Quiz do capítulo ${g.done}, o último que você leu`)}</li>
            ))}
          </ul>
        </section>
      )}
      <section className="group">
        <h2>Livros que você leu</h2>
        {read.length > 0 ? (
          <MoreList label="Livros com quiz" step={12} className="rows">
            {read.map((b) => (
              <li key={b.id}>{row(`/leitura/quiz/${b.id}`, b, b.author)}</li>
            ))}
          </MoreList>
        ) : (
          <p className="hint">
            O quiz do livro abre quando você termina de ler. Quer responder a cada capítulo? <Link href="/planos/novo">Crie uma meta com os capítulos</Link>.
          </p>
        )}
      </section>
    </Screen>
  );
}
