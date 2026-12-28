"use client";

import { useEffect, useRef, useState } from "react";
import { setCoverPhoto } from "@/app/actions";
import { bookOfCover, copiesOf, COVERS_PER_SHEET, parseCovers } from "@/lib/cover-match";
import { coverSheet, shrinkPhoto } from "@/lib/photo";
import { AiPaused, useAiPause } from "./outside-ai";

type Item = { id: string; title: string; author: string };
/** Uma foto enviada e o livro em que ela entrou. Sem livro, a pessoa escolhe, com um palpite se houver. */
type Shot = { url: string; photo: Blob; book: string | null; guess: Item | null };

const MAX_PHOTOS = 30;

/** Várias fotos de capas de uma vez: a IA reconhece cada uma e a capa entra no livro certo. */
export function CoverBatch({ books, paused }: { books: Item[]; paused: string | null }) {
  const [shots, setShots] = useState<Shot[]>([]);
  const [progress, setProgress] = useState("");
  const [error, setError] = useState("");
  const [until, setUntil] = useAiPause(paused);
  const urls = useRef<string[]>([]);
  useEffect(() => () => urls.current.forEach((url) => URL.revokeObjectURL(url)), []);

  /** Guarda a foto em todos os exemplares do livro. */
  const save = async (photo: Blob, book: Item) => {
    for (const target of copiesOf(book, books)) {
      const form = new FormData();
      form.set("bookId", target.id);
      form.set("photo", photo);
      const result = await setCoverPhoto(form);
      if (result.error) throw new Error(result.error);
    }
  };

  const send = async (files: File[]) => {
    if (!files.length) return;
    setError(files.length > MAX_PHOTOS ? `São ${MAX_PHOTOS} fotos por vez. Mandei as primeiras.` : "");
    const chosen = files.slice(0, MAX_PHOTOS);
    // A lista da página encolhe a cada capa guardada: aqui vale a do começo, sem repetir livro.
    let waiting = books;
    try {
      for (let start = 0; start < chosen.length; start += COVERS_PER_SHEET) {
        const group = chosen.slice(start, start + COVERS_PER_SHEET);
        setProgress(`Lendo ${Math.min(start + group.length, chosen.length)} de ${chosen.length}…`);
        const photos: Blob[] = [];
        for (const file of group) photos.push(await shrinkPhoto(file, 900));
        const response = await fetch(`/api/foto?capas=${photos.length}`, {
          method: "POST",
          headers: { "content-type": "image/jpeg" },
          body: await coverSheet(photos),
        });
        const data = (await response.json()) as { answer?: string; error?: string; until?: string };
        if (!response.ok) {
          if (data.until) setUntil(data.until);
          setError(start ? "Parei no meio. As capas da lista abaixo já foram lidas." : data.until ? "" : (data.error ?? "A IA não conseguiu ler as fotos."));
          break;
        }
        for (const [i, cover] of parseCovers(data.answer ?? "", photos.length).entries()) {
          const match = bookOfCover(cover, waiting);
          const book = match?.sure ? match.book : null;
          if (book) {
            await save(photos[i]!, book);
            const copies = copiesOf(book, waiting);
            waiting = waiting.filter((b) => !copies.includes(b));
          }
          const url = URL.createObjectURL(photos[i]!);
          urls.current.push(url);
          setShots((all) => [...all, { url, photo: photos[i]!, book: book?.title ?? null, guess: match?.book ?? null }]);
        }
      }
    } catch {
      setError("Não deu para terminar. O que aparece na lista abaixo já foi lido; mande as outras de novo.");
    }
    setProgress("");
  };

  const place = async (shot: Shot, id: string) => {
    const target = books.find((b) => b.id === id);
    if (!target) return;
    setError("");
    try {
      await save(shot.photo, target);
      setShots((all) => all.map((s) => (s.url === shot.url ? { ...s, book: target.title } : s)));
    } catch {
      setError("Não deu para guardar essa capa. Tente de novo.");
    }
  };

  const done = shots.filter((s) => s.book).length;
  if (!books.length && !shots.length) return null;
  return (
    <section className="card">
      <h2>Várias capas de uma vez</h2>
      {until ? (
        <AiPaused until={until}>Enquanto isso, dá para colocar as capas uma por uma aqui embaixo.</AiPaused>
      ) : (
        books.length > 0 && (
          <>
            <p>Fotografe as capas, uma em cada foto, e mande todas juntas. A IA reconhece os livros e põe cada capa no lugar.</p>
            <label className="button main file" aria-busy={!!progress}>
              {progress || "Escolher as fotos"}
              <input
                type="file"
                accept="image/*"
                multiple
                disabled={!!progress}
                onChange={(e) => {
                  const files = [...(e.target.files ?? [])];
                  e.target.value = "";
                  void send(files);
                }}
              />
            </label>
          </>
        )
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {shots.length > 0 && (
        <>
          <p role="status">
            {done === 1 ? "1 capa no lugar" : `${done} capas no lugar`}
            {done < shots.length && `, ${shots.length - done} para você dizer de que livro é`}
          </p>
          <ul className="shots">
            {shots.map((shot) => (
              <li key={shot.url}>
                <img src={shot.url} alt="" />
                {shot.book ? (
                  <b>{shot.book}</b>
                ) : (
                  <span>
                    {shot.guess && (
                      <button type="button" className="button quiet" disabled={!!progress} onClick={() => void place(shot, shot.guess!.id)}>
                        É “{shot.guess.title}”
                      </button>
                    )}
                    <select aria-label="De que livro é esta capa?" value="" disabled={!!progress} onChange={(e) => void place(shot, e.target.value)}>
                      <option value="">{shot.guess ? "Ou é outro?" : "Não reconheci. Qual é?"}</option>
                      {books.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.title}
                        </option>
                      ))}
                    </select>
                  </span>
                )}
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
