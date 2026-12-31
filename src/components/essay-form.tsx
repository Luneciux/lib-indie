"use client";

import { useState } from "react";
import { saveEssay } from "@/app/actions";
import { MAX_ESSAY_AUDIO } from "@/lib/audio";
import { essayPrompt, MAX_BODY, MAX_TITLE, parseEssay } from "@/lib/essay-import";
import { ActionForm } from "./action-form";
import { AudioButtons, TakeAudio, useAudioInput } from "./audio-input";
import { Cover } from "./cover";
import { Assistants, CopyPrompt } from "./outside-ai";

const LIMIT = 300;

type Props = {
  book: { id: string; title: string; author: string; coverUrl: string | null };
  before?: { title: string; body: string };
  /** O que a pessoa já disse na avaliação serve de ponto de partida. */
  comment: string;
};

export function EssayForm({ book, before, comment }: Props) {
  const [draft, setDraft] = useState(before ?? { title: "", body: "" });
  /** Começa pelo texto, que dá para publicar direto. A tela da IA é opcional, e ir até ela não perde o que foi escrito. */
  const [editing, setEditing] = useState(true);
  const [notes, setNotes] = useState(before ? "" : comment);
  const [error, setError] = useState("");
  const [reply, setReply] = useState("");
  const edit = (text: { title: string; body: string }) => {
    setDraft(text);
    setEditing(true);
  };
  const input = useAudioInput({ limit: LIMIT, maxSize: MAX_ESSAY_AUDIO, onError: setError });
  const { audio, recording } = input;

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
          <p className="hint">No celular, o microfone do teclado escreve o que você fala. Quem é da sua família ou seu amigo no app pode ler depois que você publicar.</p>
        </ActionForm>
        <button
          type="button"
          className="button quiet"
          onClick={() => {
            if (!before && draft.body.trim() && notes === comment) setNotes(draft.body);
            setEditing(false);
          }}
        >
          Falar, e a minha IA escreve
        </button>
      </section>
    );

  return (
    <section className="reviewer">
      <div className="ask">
        <Cover title={book.title} author={book.author} url={book.coverUrl} />
        <h2>Fale, e a sua IA escreve</h2>
        <ul className="guide">
          <li>O que ficou com você depois de ler</li>
          <li>Uma cena, uma ideia ou um personagem que marcou</li>
          <li>O que não funcionou, e para quem você indicaria</li>
        </ul>
        <AudioButtons input={input} again={audio !== null} />
        {audio && !recording && (
          <button type="button" className="link" onClick={input.clear}>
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
        {problem}
        <p className="hint">Este áudio não vai para o app. Ele fica neste aparelho até você sair desta tela.</p>
        <ol className="steps">
          <li className="card">
            <h2>Copie o prompt</h2>
            <CopyPrompt prompt={essayPrompt(book, notes)} />
          </li>
          <li className="card">
            <h2>Mande para uma IA</h2>
            <p>{notes.trim() ? "As suas anotações já vão no prompt." : "Mande o áudio na mesma conversa, ou conte lá mesmo o que achou."}</p>
            <TakeAudio input={input} />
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
        <button type="button" className="button quiet" disabled={recording} onClick={() => setEditing(true)}>
          Voltar para o texto
        </button>
      </div>
    </section>
  );
}
