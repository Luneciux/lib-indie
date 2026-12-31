import Link from "next/link";
import { BibleMap } from "@/components/bible-map";
import { Screen } from "@/components/screen";
import { getDb } from "@/db";
import { BIBLE, bibleProgress, PARTS } from "@/lib/bible";
import { getBibleReads } from "@/lib/bible-reads";
import { inBibleChallenge } from "@/lib/checkins";
import { getRoadmaps } from "@/lib/roadmaps";
import { requireUser } from "@/lib/session";
import { showsBible } from "@/lib/taste";
import { switchBible } from "@/app/actions";
import { ActionForm } from "@/components/action-form";

const MAIN = BIBLE.filter((b) => b.part !== "deutero");
const TOTAL = MAIN.reduce((sum, b) => sum + b.chapters, 0);

export default async function Biblia() {
  const user = await requireUser("/biblia");
  if (!(await showsBible(getDb(), user.id)))
    return (
      <Screen block back="/" title="Bíblia">
        <section className="card">
          <h2>A leitura bíblica está desligada</h2>
          <p className="hint">Ligue para marcar capítulos e montar planos. É o mesmo que marcar Cristianismo em Meu perfil de leitor, e lá dá para desmarcar.</p>
          <ActionForm action={switchBible} submit="Ligar a leitura bíblica" pendingLabel="Ligando…" hidden={{ on: "on" }} />
        </section>
      </Screen>
    );
  const [reads, plans, playing] = await Promise.all([getBibleReads(getDb(), user.id), getRoadmaps(getDb(), user.id), inBibleChallenge(getDb(), user.id)]);
  const progress = bibleProgress(reads);
  const read = MAIN.reduce((sum, b) => sum + progress.get(b.id)!, 0);
  const books = MAIN.filter((b) => progress.get(b.id) === b.chapters).length;
  const byBook: Record<string, number[]> = {};
  for (const r of reads) byBook[r.book] = [...new Set([...(byBook[r.book] ?? []), r.chapter])];
  const withBible = plans.filter((p) => p.bible);
  return (
    <Screen block back="/planos" title="Bíblia" tagline={`${read.toLocaleString("pt-BR")} de ${TOTAL.toLocaleString("pt-BR")} capítulos, ${books} de 66 livros`}>
      {/* Na tela larga, o resumo fica parado ao lado dos livros. No celular, tudo segue em uma coluna. */}
      <div className="bible-page">
        <aside className="bible-side">
          <progress className="thick" value={read} max={TOTAL} aria-label="Quanto da Bíblia você já leu" />
          <dl className="bible-parts">
            {PARTS.filter((p) => p.id !== "deutero").map((p) => {
              const mine = MAIN.filter((b) => b.part === p.id);
              const [done, all] = [mine.reduce((sum, b) => sum + progress.get(b.id)!, 0), mine.reduce((sum, b) => sum + b.chapters, 0)];
              return (
                <div key={p.id}>
                  <dt>{p.label}</dt>
                  <dd>
                    {done} de {all}
                  </dd>
                  <progress value={done} max={all} aria-hidden />
                </div>
              );
            })}
          </dl>
          {withBible.map((p) => (
            <Link key={p.id} href={`/planos/${p.id}`} className="button main">
              Leitura de hoje: {p.name}
            </Link>
          ))}
          {!withBible.length && read < TOTAL && (
            <Link href="/planos/novo?modo=biblia" className="button main">
              {read ? "Criar plano com o que falta" : "Criar plano de leitura"}
            </Link>
          )}
          <Link href="/biblia/ler" className="button quiet">
            Ler no app
          </Link>
        </aside>
        {/* Com um plano ou uma disputa andando, o toque quase sempre é a leitura do dia. */}
        <BibleMap reads={byBook} when={playing || withBible.some((p) => p.bible!.started) ? "hoje" : "antes"} />
      </div>
    </Screen>
  );
}
