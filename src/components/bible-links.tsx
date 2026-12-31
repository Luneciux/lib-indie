import Link from "next/link";
import { bibleBook } from "@/lib/bible";
import type { Link as BibleLink } from "@/lib/bible-links";

/** "Efésios 5 e 6", "João 4, 11 a 12 e 20", ou só "Jonas". */
export function placeName({ book, chapters = [] }: BibleLink) {
  const runs = chapters.flatMap(([from, to]) => (to - from > 1 ? [`${from} a ${to}`] : to > from ? [`${from}`, `${to}`] : [`${from}`]));
  const last = runs.pop();
  return [bibleBook(book)!.name, last && (runs.length ? `${runs.join(", ")} e ${last}` : last)].filter(Boolean).join(" ");
}

/** Na página do livro: com que parte da Bíblia ele se relaciona. Cada uma abre no leitor. */
export function BibleLinks({ links }: { links: BibleLink[] }) {
  const row = (label: string, some: BibleLink[]) =>
    some.length > 0 && (
      <>
        <p>{label}</p>
        <div className="chips wrap">
          {some.map((l) => (
            <Link key={`${l.book} ${l.chapters}`} href={`/biblia/ler?livro=${l.book}&capitulo=${l.chapters?.[0]?.[0] ?? 1}`}>
              {placeName(l)}
            </Link>
          ))}
        </div>
      </>
    );
  return links.length ? (
    <section className="card bible-links">
      <h2>Na Bíblia</h2>
      {row("Este livro é sobre", links.filter((l) => l.direct))}
      {row(links.some((l) => l.direct) ? "E se relaciona com" : "Este livro se relaciona com", links.filter((l) => !l.direct))}
    </section>
  ) : null;
}
