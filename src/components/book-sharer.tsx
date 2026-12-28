"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { shareBook, unshareBook } from "@/app/actions";
import { sendLink } from "./share-link";

type Props = { bookId: string; title: string; author: string; url: string | null; audio: boolean; hasReview: boolean; hasAudio: boolean };

/** Link público do livro com a minha avaliação, para quem não usa o app. */
export function BookSharer({ bookId, title, author, url: saved, audio, hasReview, hasAudio }: Props) {
  const [url, setUrl] = useState(saved);
  const [withAudio, setWithAudio] = useState(audio);
  const [message, setMessage] = useState("");
  const [pending, start] = useTransition();

  const create = (audioToo: boolean) =>
    start(async () => {
      const result = await shareBook(bookId, audioToo);
      setMessage(result.error ?? "");
      if (result.url) setUrl(result.url);
    });
  const stop = () =>
    start(async () => {
      const result = await unshareBook(bookId);
      setMessage(result.error ?? "O link parou de funcionar.");
      if (!result.error) setUrl(null);
    });

  return (
    <div className="invite">
      <p>Quem abrir o link vê a capa, o seu primeiro nome e a sua avaliação. Não precisa de conta, e não vê a sua família, a casa nem com quem o livro está.</p>
      {!hasReview && (
        <p className="hint">
          Você ainda não avaliou este livro. <Link href={`/livro/${bookId}/avaliar`}>Avaliar antes de mandar</Link>
        </p>
      )}
      {hasAudio && (
        <label className="check">
          <input
            type="checkbox"
            checked={withAudio}
            disabled={pending}
            onChange={(e) => {
              setWithAudio(e.target.checked);
              if (url) create(e.target.checked);
            }}
          />
          <span>
            Mandar também o meu áudio
            <small>Qualquer pessoa com o link pode ouvir</small>
          </span>
        </label>
      )}
      {url ? (
        <>
          <input readOnly value={url} aria-label="Link do livro" onFocus={(e) => e.target.select()} />
          <button
            type="button"
            className="button main"
            onClick={async () => setMessage(await sendLink({ title, text: `Olha este livro: ${title}${author && `, de ${author}`}`, url }))}
          >
            Enviar link
          </button>
          <Link href={new URL(url).pathname} className="button quiet">
            Ver como fica
          </Link>
          <button type="button" className="button quiet" disabled={pending} onClick={stop}>
            Desligar o link
          </button>
        </>
      ) : (
        <button type="button" className="button main" disabled={pending} onClick={() => create(withAudio)}>
          {pending ? "Criando link…" : "Criar link"}
        </button>
      )}
      {message && <p role="status">{message}</p>}
    </div>
  );
}
