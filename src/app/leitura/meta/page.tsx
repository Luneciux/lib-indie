import Link from "next/link";
import { GoalExample } from "@/components/book-goal";
import { Cover } from "@/components/cover";
import { GoalPicker } from "@/components/goal-picker";
import { MiniTrail } from "@/components/mini-trail";
import { Screen } from "@/components/screen";
import { Sheet } from "@/components/sheet";
import { getDb } from "@/db";
import { getGoals, goalText } from "@/lib/goals";
import { getReadShelf } from "@/lib/reading";
import { requireUser } from "@/lib/session";

export const metadata = { title: "Metas e trilhas" };

/** Todas as minhas metas, cada uma com a sua trilha. */
export default async function Metas() {
  const user = await requireUser("/leitura/meta");
  const [goals, shelf] = await Promise.all([getGoals(getDb(), user.id), getReadShelf(getDb(), user.id)]);
  const books = shelf
    .filter((b) => !goals.some((g) => g.bookId === b.readingId))
    .sort((a, b) => Number(b.reading) - Number(a.reading))
    .map((b) => ({ id: b.readingId ?? b.id, title: b.title, author: b.author, coverUrl: b.coverUrl, reading: b.reading }));
  return (
    <Screen block back="/" title="Metas e trilhas" tagline="Um pouco por dia, até o fim do livro">
      {goals.length === 0 && (
        <section className="card book-goal">
          <h2>Seu livro vira uma trilha</h2>
          <p>Escolha um livro e quanto ler por dia. Depois é só tocar em cada capítulo que você ler, responder ao quiz e buscar a platina.</p>
          <GoalExample />
        </section>
      )}
      {goals.length > 0 && (
        <ul className="goal-list">
          {goals.map((g) => (
            <li key={g.bookId}>
              <Link href={`/leitura/meta/${g.bookId}`} className="card goal-top">
                <Cover title={g.title} author={g.author} url={g.coverUrl} />
                <div>
                  <b>{g.title}</b>
                  <progress max={g.perDay} value={Math.min(g.today, g.perDay)} aria-label="Meta de hoje" />
                  <small>{goalText(g)}</small>
                  {g.chapters > 0 && (
                    <>
                      <MiniTrail chapters={g.chapters} done={g.done} />
                      <small>
                        {g.done} de {g.chapters} capítulos lidos
                      </small>
                    </>
                  )}
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <Sheet title="Escolha o livro" trigger={goals.length ? "Nova meta" : "Escolher um livro"} triggerClass={goals.length ? "button quiet" : "button main"}>
        <GoalPicker books={books} />
      </Sheet>
    </Screen>
  );
}
