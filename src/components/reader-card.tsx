import Link from "next/link";
import type { CSSProperties } from "react";
import { LOVED } from "@/lib/loved-books";
import { readerType } from "@/lib/reader-type";
import type { Taste } from "@/lib/taste";
import { Cover } from "./cover";

/** O perfil de leitor dentro do meu perfil. Só a própria pessoa vê. */
export function ReaderCard({ taste }: { taste: Taste | null }) {
  const loved = LOVED.filter((b) => taste?.loved?.includes(b.id));
  const likes = [...(taste?.genres ?? []), ...(taste?.themes ?? []), ...(taste?.authors ?? [])];
  const empty = likes.length + loved.length === 0;
  const type = readerType(taste?.genres ?? [], taste?.pace ?? "");
  return (
    <section className="group" id="leitor">
      <h2>Perfil de leitor</h2>
      <div className="card taste">
        {empty ? (
          <p>Toque nos livros que você ama e descubra o seu tipo de leitor. As sugestões passam a seguir o seu gosto.</p>
        ) : (
          <>
            <div className="quiz-type" style={{ "--tone": `var(--${type.tone})` } as CSSProperties}>
              <small>Seu tipo de leitor</small>
              <b>{type.name}</b>
              <p>{type.text}</p>
            </div>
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
        <Link href="/leitor" className="button quiet">
          {empty ? "Descobrir o meu tipo" : "Mudar as respostas"}
        </Link>
        <p className="hint">Só você vê esta parte.</p>
      </div>
    </section>
  );
}
