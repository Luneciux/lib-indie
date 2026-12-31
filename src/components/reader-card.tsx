import Link from "next/link";
import { getDb } from "@/db";
import { LOVED } from "@/lib/loved-books";
import { buildReader } from "@/lib/reader-type";
import { getMyReads } from "@/lib/reading";
import { getShelfItems } from "@/lib/shelf-items";
import { readSignal } from "@/lib/suggestions";
import { getTaste } from "@/lib/taste";
import { Cover } from "./cover";
import { ReaderPortrait } from "./reader-portrait";

/** O perfil de leitor dentro do meu perfil. Só a própria pessoa vê. */
export async function ReaderCard({ userId }: { userId: string }) {
  const db = getDb();
  const [taste, { items }, reads] = await Promise.all([getTaste(db, userId), getShelfItems(db, userId), getMyReads(db, userId)]);
  const read = readSignal(items, reads);
  const loved = LOVED.filter((b) => taste?.loved?.includes(b.id));
  const likes = [...(taste?.genres ?? []), ...(taste?.themes ?? []), ...(taste?.authors ?? [])];
  const reader = buildReader({ genres: taste?.genres ?? [], loved: taste?.loved ?? null, picks: taste?.picks ?? null, pace: taste?.pace ?? "" }, read);
  const empty = reader.empty && likes.length === 0;
  return (
    <section className="group" id="leitor">
      <h2>Perfil de leitor</h2>
      <div className="card taste">
        {empty ? (
          <p>Toque nos livros que você ama e descubra o seu tipo de leitor. As sugestões passam a seguir o seu gosto.</p>
        ) : (
          <>
            <ReaderPortrait reader={reader} />
            {reader.reads > 0 && (
              <p className="hint">
                {reader.reads === 1 ? "O livro que você leu já entrou" : `Os ${reader.reads} livros que você leu já entraram`} nesta conta. A cada livro terminado ou avaliado, o retrato muda.
              </p>
            )}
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
          </>
        )}
        {!empty && (
          <Link href="/leitor?so=duelos" className="button main">
            {taste?.picks?.length ? "Jogar mais duelos" : "Jogar os duelos de livros"}
          </Link>
        )}
        <Link href="/leitor" className={empty ? "button main" : "button quiet"}>
          {empty ? "Descobrir o meu tipo" : "Mudar as respostas"}
        </Link>
        <p className="hint">Só você vê esta parte.</p>
      </div>
    </section>
  );
}
