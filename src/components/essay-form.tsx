"use client";

import { useState } from "react";
import { saveEssay } from "@/app/actions";
import { MAX_ESSAY_AUDIO } from "@/lib/audio";
import { essayPrompt, MAX_BODY, MAX_TITLE, parseEssay } from "@/lib/essay-import";
import { ActionForm } from "./action-form";
import { AudioButtons, DownloadAudio, useAudioInput } from "./audio-input";
import { Cover } from "./cover";
import { AiPaused, Assistants, CopyPrompt, useAiPause } from "./outside-ai";

const LIMIT = 300;

type Props = {
  book: { id: string; title: string; author: string; coverUrl: string | null };
  before?: { title: string; body: string };
  /** O que a pessoa já disse na avaliação serve de ponto de partida. */
  comment: string;
  ai: boolean;
  paused: string | null;
};

export function EssayForm({ book, before, comment, ai, paused }: Props) {
  const [draft, setDraft] = useState(before ?? { title: "", body: "" });
  /** Começa pelo texto, que dá para publicar direto. A tela da IA é opcional, e ir até ela não perde o que foi escrito. */
  const [editing, setEditing] = useState(true);
  const [notes, setNotes] = useState(before ? "" : comment);
  const [writing, setWriting] = useState(false);
  const [error, setError] = useState("");
  const [reply, setReply] = useState("");
  const [outside, setOutside] = useState(!ai);
  const [until, setUntil] = useAiPause(paused);
  const edit = (text: { title: string; body: string }) => {
    setDraft(text);
    setEditing(true);
  };
  const input = useAudioInput({ limit: LIMIT, maxSize: MAX_ESSAY_AUDIO, onError: setError });
  const { audio, recording } = input;

  const write = async () => {
    setWriting(true);
    setError("");
    const form = new FormData();
    if (audio) form.set("audio", audio);
    form.set("notes", notes);
    form.set("title", book.title);
    form.set("author", book.author);
    try {
      const response = await fetch("/api/resenha", { method: "POST", body: form });
      const data = (await response.json()) as { error?: string; text?: string; until?: string; essay?: { title: string; body: string } };
      if (data.essay) return edit(data.essay);
      // O áudio já foi ouvido: o texto dele fica nas anotações e não precisa ir de novo.
      if (data.text) {
        setNotes(data.text);
        input.clear();
      }
      if (!data.until) throw new Error(data.error);
      setUntil(data.until);
      setOutside(true);
    } catch (failure) {
      const known = failure instanceof Error && !(failure instanceof TypeError || failure instanceof SyntaxError) && failure.message;
      setError(known || "Não deu para falar com a IA agora. Tente de novo.");
    } finally {
      setWriting(false);
    }
  };

  const problem = error && (
    <p className="error" role="alert">
      {error}
    </p>
  );

  if (editing)
    return (
      <section className="reviewer">
        <ActionForm action={saveEssay} submit={before ? "Salvar" : "Publicar"} pendingLabel={before ? "Salvando…" : "Publicando…"} hidden={{ bookId: book.id }}>
          <label>
            Título
            <input name="title" value={draft.title} maxLength={MAX_TITLE} placeholder={`Sobre ${book.title}`} onChange={(e) => setDraft({ ...draft, title: e.target.value })} />
          </label>
          <label>
            Resenha
            <textarea name="body" className="essay-body" value={draft.body} rows={9} maxLength={MAX_BODY} required onChange={(e) => setDraft({ ...draft, body: e.target.value })} />
          </label>
          <p className="hint">Quem é da sua família ou seu amigo no app pode ler depois que você publicar.</p>
        </ActionForm>
        <button
          type="button"
          className="button quiet"
          onClick={() => {
            if (!before && draft.body.trim() && notes === comment) setNotes(draft.body);
            setEditing(false);
          }}
        >
          {ai ? "Falar, e a IA escreve" : "Escrever com uma IA"}
        </button>
      </section>
    );

  return (
    <section className="reviewer">
      <div className="ask">
        <Cover title={book.title} author={book.author} url={book.coverUrl} />
        <h2>Fale, e a IA escreve</h2>
        <ul className="guide">
          <li>O que ficou com você depois de ler</li>
          <li>Uma cena, uma ideia ou um personagem que marcou</li>
          <li>O que não funcionou, e para quem você indicaria</li>
        </ul>
        <AudioButtons input={input} again={audio !== null} disabled={writing} />
        {audio && !recording && (
          <button type="button" className="link" onClick={input.clear} disabled={writing}>
            Tirar o áudio
          </button>
        )}
        <textarea
          rows={5}
          maxLength={9000}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Ou anote as ideias aqui, do seu jeito"
          aria-label="Suas anotações"
        />
        {!before && comment && notes === comment && <p className="hint">Isto é o que você disse na avaliação. Mude, apague ou some com um áudio.</p>}
        {!reply && problem}
        {ai && until && <AiPaused until={until}>Você pode escrever a resenha ou usar a sua própria IA.</AiPaused>}
        {ai && !until && (
          <button type="button" className="button main" onClick={write} disabled={writing || recording || (!audio && !notes.trim())}>
            {writing ? (audio ? "Ouvindo e escrevendo…" : "Escrevendo…") : "Escrever com a IA"}
          </button>
        )}
        <button type="button" className={`button ${ai && !until ? "quiet" : "main"}`} disabled={writing || recording} onClick={() => setEditing(true)}>
          Voltar para o texto
        </button>
        <p className="hint">O áudio serve só para escrever o texto. O app não guarda.</p>
        <details className="outside" open={outside} onToggle={(e) => setOutside(e.currentTarget.open)}>
          <summary>Escrever com outra IA</summary>
          <ol className="steps">
            <li className="card">
              <h2>Copie o prompt</h2>
              <CopyPrompt prompt={essayPrompt(book, notes)} />
            </li>
            <li className="card">
              <h2>Mande para uma IA</h2>
              <p>{notes.trim() ? "As suas anotações já vão no prompt." : "Mande junto o áudio, ou conte lá mesmo o que achou."}</p>
              <DownloadAudio input={input} />
              <Assistants />
            </li>
            <li className="card">
              <h2>Cole a resposta</h2>
              <textarea rows={4} value={reply} onChange={(e) => setReply(e.target.value)} aria-label="Resposta da IA" />
              <button type="button" className="button main" disabled={!reply.trim() || recording} onClick={() => edit(parseEssay(reply) ?? draft)}>
                Usar a resposta
              </button>
            </li>
          </ol>
        </details>
      </div>
    </section>
  );
}
