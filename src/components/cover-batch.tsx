"use client";

import { useEffect, useRef, useState } from "react";
import { setCoverPhoto } from "@/app/actions";
import { bookOfCover, copiesOf, coverPrompt, COVERS_PER_SHEET, parseCovers } from "@/lib/cover-match";
import { coverSheet, shrinkPhoto } from "@/lib/photo";
import { Assistants, CopyPrompt } from "./outside-ai";

type Item = { id: string; title: string; author: string };
/** Uma foto escolhida e o livro em que ela entrou. Sem livro, a pessoa escolhe, com um palpite se houver. */
type Shot = { url: string; photo: Blob; book: string | null; guess: Item | null };

const MAX_PHOTOS = 30;

/** Várias fotos de capas de uma vez: a pessoa diz de que livro é cada uma, ou leva as folhas numeradas a uma IA de fora. */
export function CoverBatch({ books }: { books: Item[] }) {
  const [shots, setShots] = useState<Shot[]>([]);
  const [sheets, setSheets] = useState<File[]>([]);
  const [reply, setReply] = useState("");
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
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

  const choose = async (files: File[]) => {
    if (!files.length) return;
    setError(files.length > MAX_PHOTOS ? `São ${MAX_PHOTOS} fotos por vez. Peguei as primeiras.` : "");
    setBusy("Abrindo as fotos…");
    try {
      const opened: Shot[] = [];
      for (const file of files.slice(0, MAX_PHOTOS)) {
        const photo = await shrinkPhoto(file, 900);
        const url = URL.createObjectURL(photo);
        urls.current.push(url);
        opened.push({ url, photo, book: null, guess: null });
      }
      const pages: File[] = [];
      for (let start = 0; start < opened.length; start += COVERS_PER_SHEET) {
        const sheet = await coverSheet(opened.slice(start, start + COVERS_PER_SHEET).map((s) => s.photo), start + 1);
        pages.push(new File([sheet], `capas-${pages.length + 1}.jpg`, { type: "image/jpeg" }));
      }
      setShots(opened);
      setSheets(pages);
      setReply("");
    } catch {
      setError("Uma das fotos não abriu. Tente com outras.");
    }
    setBusy("");
  };

  /** Põe cada capa no livro que a IA da pessoa reconheceu. */
  const takeReply = async () => {
    const seen = parseCovers(reply, shots.length);
    if (seen.every((s) => !s)) return setError("Não achei as capas nessa resposta. Copie a resposta inteira da IA e cole de novo.");
    setError("");
    setBusy("Guardando…");
    // A lista da página encolhe a cada capa guardada: aqui vale a do começo, sem repetir livro.
    let waiting = books;
    try {
      for (const [i, shot] of shots.entries()) {
        const match = shot.book ? null : bookOfCover(seen[i]!, waiting);
        if (!match) continue;
        if (match.sure) {
          await save(shot.photo, match.book);
          const copies = copiesOf(match.book, waiting);
          waiting = waiting.filter((b) => !copies.includes(b));
        }
        const now = match.sure ? { book: match.book.title } : { guess: match.book };
        setShots((all) => all.map((s) => (s.url === shot.url ? { ...s, ...now } : s)));
      }
      setReply("");
    } catch {
      setError("Não deu para terminar. As capas que já entraram estão marcadas; toque de novo para seguir.");
    }
    setBusy("");
  };

  /** As folhas vão pela janela de compartilhar ou, onde não há uma, viram arquivos. */
  const download = () => {
    for (const sheet of sheets) {
      const link = document.createElement("a");
      link.href = URL.createObjectURL(sheet);
      link.download = sheet.name;
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
    }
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
  const left = shots.length - done;
  if (!books.length && !shots.length) return null;
  return (
    <section className="card">
      <h2>Várias capas de uma vez</h2>
      {books.length > 0 && (
        <>
          <p>Fotografe as capas, uma em cada foto, e escolha todas juntas. Depois diga de que livro é cada uma, ou peça para a sua IA reconhecer.</p>
          <label className={`button file ${shots.length ? "quiet" : "main"}`} aria-busy={!!busy}>
            {busy || (shots.length ? "Escolher outras fotos" : "Escolher as fotos")}
            <input
              type="file"
              accept="image/*"
              multiple
              disabled={!!busy}
              onChange={(e) => {
                const files = [...(e.target.files ?? [])];
                e.target.value = "";
                void choose(files);
              }}
            />
          </label>
        </>
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {left > 0 && (
        <details className="outside">
          <summary>Reconhecer os livros com a minha IA</summary>
          <ol className="steps">
            <li className="card">
              <h2>Copie o prompt</h2>
              <CopyPrompt prompt={coverPrompt(shots.length)} />
            </li>
            <li className="card">
              <h2>Mande para uma IA</h2>
              <p>{sheets.length === 1 ? "Mande a folha com as capas numeradas e o prompt" : `Mande as ${sheets.length} folhas com as capas numeradas e o prompt`} na mesma mensagem.</p>
              {navigator.canShare?.({ files: sheets }) && (
                <button type="button" className="button quiet" onClick={() => void navigator.share({ files: sheets }).catch(() => {})}>
                  Mandar para o app da IA
                </button>
              )}
              <button type="button" className="link" onClick={download}>
                {sheets.length === 1 ? "Baixar a folha" : "Baixar as folhas"}
              </button>
              <Assistants />
            </li>
            <li className="card">
              <h2>Cole a resposta</h2>
              <textarea rows={4} value={reply} spellCheck={false} onChange={(e) => setReply(e.target.value)} aria-label="Resposta da IA" placeholder='{"capas": [{"numero": 1, …' />
              <button type="button" className="button main" disabled={!reply.trim() || !!busy} onClick={() => void takeReply()}>
                Pôr as capas nos livros
              </button>
            </li>
          </ol>
        </details>
      )}
      {shots.length > 0 && (
        <>
          <p role="status">
            {done === 1 ? "1 capa no lugar" : `${done} capas no lugar`}
            {left > 0 && `, ${left} para você dizer de que livro é`}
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
                      <button type="button" className="button quiet" disabled={!!busy} onClick={() => void place(shot, shot.guess!.id)}>
                        É “{shot.guess.title}”
                      </button>
                    )}
                    <select aria-label="De que livro é esta capa?" value="" disabled={!!busy} onChange={(e) => void place(shot, e.target.value)}>
                      <option value="">{shot.guess ? "Ou é outro?" : "De que livro é?"}</option>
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
