import Link from "next/link";
import { deleteCheckin } from "@/app/actions";
import type { FeedItem } from "@/lib/checkins";
import { formatTime } from "@/lib/dates";
import { ActionForm } from "./action-form";
import { Avatar } from "./avatar";
import { Cover } from "./cover";
import { Medal } from "./medal";
import { Dots, Sheet } from "./sheet";

const some = (n: number, one: string, many: string) => (n > 0 ? [`${n.toLocaleString("pt-BR")} ${n === 1 ? one : many}`] : []);
const amounts = (c: Pick<FeedItem, "minutes" | "chapters" | "pages" | "blocks" | "goalMet">) =>
  [...some(c.minutes, "min", "min"), ...some(c.chapters, "capítulo", "capítulos"), ...some(c.pages, "página", "páginas"), ...some(c.blocks, "bloco de foco", "blocos de foco"), ...(c.goalMet ? ["meta batida"] : [])].join(", ");

/** Os check-ins por dia. O que a pessoa leu do mesmo livro no mesmo dia vem em uma linha só, somado. */
export function Feed({ items, dayName }: { items: FeedItem[]; dayName: (day: string) => string }) {
  const days = [...new Set(items.map((c) => c.day))];
  return (
    <section className="card feed">
      <h2>Últimos check-ins</h2>
      {days.map((day) => (
        <div key={day}>
          <h3>{dayName(day)}</h3>
          <ul>
            {items
              .filter((c) => c.day === day)
              .map((c) => (
                <li key={c.key}>
                  <Avatar name={c.name} image={c.image} />
                  <span>
                    <b>{c.isMine ? "Você" : c.name}</b>
                    {c.book && (c.book.href ? <Link href={c.book.href}>{c.book.title}</Link> : <span>{c.book.title}</span>)}
                    {amounts(c) && <small>{amounts(c)}</small>}
                    {c.logs.map((log) => log.note && <q key={log.id}>{log.note}</q>)}
                    {c.won.map((b) => (
                      <span key={b.key} className="won-now">
                        <Medal icon={b.icon} tone={b.tone} />
                        Ganhou a badge {b.name}
                      </span>
                    ))}
                  </span>
                  {c.isMine && (
                    <Sheet title={c.logs.length === 1 ? "Seu check-in" : "Seus check-ins"} trigger={<Dots />} triggerClass="feed-more" triggerLabel="Opções do check-in">
                      <p>Apagar tira os minutos, as páginas e, se for o único do dia, o dia da sua sequência.</p>
                      <ul className="feed-logs">
                        {c.logs.map((log) => (
                          <li key={log.id}>
                            <span>
                              <b>Marcado às {formatTime(log.createdAt)}</b>
                              <small>{amounts(log) || "Só o dia, sem quantidade"}</small>
                              {log.note && <q>{log.note}</q>}
                            </span>
                            <ActionForm action={deleteCheckin} submit="Apagar" pendingLabel="Apagando…" tone="danger" hidden={{ id: log.id }} />
                          </li>
                        ))}
                      </ul>
                    </Sheet>
                  )}
                  {c.book && <Cover title={c.book.title} author={c.book.author} url={c.book.coverUrl} />}
                </li>
              ))}
          </ul>
        </div>
      ))}
    </section>
  );
}
