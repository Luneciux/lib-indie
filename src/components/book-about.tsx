"use client";

import { useEffect, useRef, useState } from "react";
import type { BookInfo } from "@/lib/book-info";
import { storyFrom, writerFrom, type Passage, type Writer } from "@/lib/wiki";

/** Um texto que abre inteiro com um toque, e diz de onde veio. */
function Prose({ passage }: { passage: Passage }) {
  const ref = useRef<HTMLParagraphElement>(null);
  const [open, setOpen] = useState(false);
  const [long, setLong] = useState(false);
  useEffect(() => {
    const p = ref.current;
    if (!p || open) return;
    const watch = new ResizeObserver(() => setLong(p.scrollHeight > p.clientHeight + 2));
    watch.observe(p);
    return () => watch.disconnect();
  }, [open]);
  return (
    <>
      <p ref={ref} className={open ? "prose" : "prose cut"}>
        {passage.text}
      </p>
      {(long || open) && (
        <button type="button" className="more-text" aria-expanded={open} onClick={() => setOpen(!open)}>
          {open ? "Mostrar menos" : "Ler tudo"}
        </button>
      )}
      <p className="source">
        Fonte:{" "}
        {passage.url ? (
          <a href={passage.url} target="_blank" rel="noreferrer">
            {passage.source}
          </a>
        ) : (
          passage.source
        )}
        {passage.source === "Wikipédia" && ", licença CC BY-SA"}
      </p>
    </>
  );
}

type Info = BookInfo & { isbn: string | null; byCover: boolean };
type Loaded = { info?: Info | null; story?: Passage | null; author?: Writer | null };

/** Sinopse, páginas, história e autor. Cada parte aparece quando o site dela responde. */
export function BookAbout({ bookId, title, author: by }: { bookId: string; title: string; author: string }) {
  const [loaded, setLoaded] = useState<Loaded>({});
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let gone = false;
    const put = <K extends keyof Loaded>(key: K, value: Promise<Loaded[K]>) =>
      value
        .catch(() => {
          if (!gone) setFailed(true);
          return null;
        })
        .then((v) => gone || setLoaded((now) => ({ ...now, [key]: v })));
    put(
      "info",
      fetch(`/api/sobre?livro=${bookId}`).then(async (r) => {
        if (!r.ok) throw new Error();
        return ((await r.json()) as { info: Info }).info;
      }),
    );
    put("story", storyFrom({ title, author: by }));
    put("author", writerFrom({ title, author: by }));
    return () => {
      gone = true;
    };
  }, [bookId, title, by]);

  const { info, story, author } = loaded;
  const { pages = null, edition = null, synopsis = null, isbn = null, byCover = false } = info ?? {};
  const waiting = info === undefined || story === undefined || author === undefined;
  const empty = !isbn && !pages && !edition && !synopsis && !story && !author;
  // Site fora do ar não é o mesmo que livro sem informação.
  if (empty && !waiting && failed) return null;
  if (empty && !waiting)
    return (
      <section className="card about">
        <h2>Sobre o livro</h2>
        <p className="hint">Os catálogos não têm informações deste livro. Se o título ou o autor estiver incompleto, corrigir pode ajudar.</p>
      </section>
    );
  return (
    <section className="card about" aria-busy={waiting}>
      <h2>Sobre o livro</h2>
      {(pages || edition || isbn) && (
        <dl className="facts">
          {pages && (
            <div>
              <dt>Páginas</dt>
              <dd>{pages.exact ? pages.count : `Cerca de ${pages.count}`}</dd>
            </div>
          )}
          {edition && (
            <div>
              <dt>Edição</dt>
              <dd>{edition}</dd>
            </div>
          )}
          {isbn && (
            <div>
              <dt>{byCover ? "ISBN, achado pela capa" : "ISBN"}</dt>
              <dd>{isbn}</dd>
            </div>
          )}
        </dl>
      )}
      {synopsis && (
        <div>
          <h3>Sinopse</h3>
          <Prose passage={synopsis} />
        </div>
      )}
      {story && (
        <div>
          <h3>A história do livro</h3>
          <Prose passage={story} />
        </div>
      )}
      {author && (
        <div>
          <h3>Quem escreveu</h3>
          <p className="writer">
            {author.image && <img src={author.image} alt="" referrerPolicy="no-referrer" />}
            <b>{author.name}</b>
          </p>
          <Prose passage={author} />
        </div>
      )}
      {waiting && (
        <div aria-hidden>
          <span className="ghost" />
          <span className="ghost" />
          <span className="ghost" />
        </div>
      )}
    </section>
  );
}
