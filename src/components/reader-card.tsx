import Link from "next/link";
import { getDb } from "@/db";
import { likedGenres } from "@/lib/genres";
import { FIRST_COVERS, LOVED } from "@/lib/loved-books";
import { getRowsInput, readerRows } from "@/lib/reader-rows";
import { buildReader } from "@/lib/reader-type";
import { readSignal } from "@/lib/suggestions";
import { Cover } from "./cover";
import { ReaderPortrait } from "./reader-portrait";
import { MarksList, ReaderRows } from "./reader-rows";
import { Sheet } from "./sheet";

/** O perfil de leitor dentro do meu perfil: o retrato, os livros para mim e as respostas. Só a própria pessoa vê. */
export async function ReaderCard({ userId }: { userId: string }) {
  const input = await getRowsInput(getDb(), userId);
  const { items, reads, taste, marks, wishes } = input;
  const read = readSignal(items, reads);
  const loved = LOVED.filter((b) => taste?.loved?.includes(b.id));
  const likes = [...(taste?.genres ?? []), ...(taste?.christian ? ["Cristianismo"] : []), ...(taste?.themes ?? []), ...(taste?.authors ?? [])];
  const reader = buildReader({ genres: likedGenres(taste), loved: taste?.loved ?? null, picks: taste?.picks ?? null, pace: taste?.pace ?? "" }, read);
  const empty = reader.empty && likes.length === 0;
  const rows = readerRows(input);
  const starts = empty && rows.length === 0;
  return (
    <section className="group" id="leitor">
      <h2>Perfil de leitor</h2>
      <div className="card taste">
        {empty ? (
          <p>{starts ? "Qual destes você ama? Toque em um e descubra o seu tipo de leitor. Os livros para você aparecem aqui." : "Toque nos livros que você ama e descubra o seu tipo de leitor. As sugestões passam a seguir o seu gosto."}</p>
        ) : (
          <>
            <ReaderPortrait reader={reader} />
            {reader.reads > 0 && (
              <p className="hint">
                {reader.reads === 1 ? "O livro que você leu já entrou" : `Os ${reader.reads} livros que você leu já entraram`} nesta conta. A cada livro terminado ou avaliado, o retrato muda.
              </p>
            )}
          </>
        )}
        {starts && (
          <ul className="reader-starts">
            {FIRST_COVERS.map((id) => LOVED.find((b) => b.id === id)!).map((b) => (
              <li key={b.id}>
                <Link href={`/leitor?ama=${b.id}`} aria-label={`${b.title}, ${b.author}`}>
                  <Cover title={b.title} author={b.author} url={b.coverUrl} />
                </Link>
              </li>
            ))}
          </ul>
        )}
        {empty && (
          <Link href="/leitor" className="button main">
            Descobrir o meu tipo
          </Link>
        )}
      </div>

      {!starts && <ReaderRows rows={rows} wanted={wishes.map(({ title, author }) => ({ title, author }))} marks={marks} />}

      {(!empty || marks.length > 0) && (
        <div className="card taste">
          {loved.length > 0 && (
            <div>
              <small>Livros que você ama</small>
              <ul className="reader-loved">
                {loved.map((b) => (
                  <li key={b.id}>
                    <Cover title={b.title} author={b.author} url={b.coverUrl} />
                  </li>
                ))}
              </ul>
            </div>
          )}
          {likes.length > 0 && (
            <div className="chips wrap">
              {likes.map((l) => (
                <span key={l}>{l}</span>
              ))}
            </div>
          )}
          {!empty && (
            <>
              <Link href="/leitor?so=duelos" className="button main">
                {taste?.picks?.length ? "Jogar mais duelos" : "Jogar os duelos de livros"}
              </Link>
              <Link href="/leitor" className="button quiet">
                Mudar as respostas
              </Link>
            </>
          )}
          {marks.length > 0 && (
            <Sheet title="O que você disse das sugestões" triggerClass="link" trigger="Rever o que você disse das sugestões">
              <MarksList marks={marks} />
            </Sheet>
          )}
          <p className="hint">Só você vê esta parte.</p>
        </div>
      )}
    </section>
  );
}
