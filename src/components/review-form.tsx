"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { saveReview } from "@/app/actions";
import { ANSWERS, formatScore, QUESTIONS, scoreFrom, type Answers } from "@/lib/review-score";
import { parseReview, reviewPrompt } from "@/lib/review-import";
import { Cover } from "./cover";
import { AiPaused, Assistants, CopyPrompt, useAiPause } from "./outside-ai";

const LIMIT = 120;
const FORMATS = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg"];
const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

type Props = {
  book: { id: string; title: string; author: string; coverUrl: string | null };
  before?: { answers: Answers; score: number; comment: string; hasAudio: boolean };
  /** Com IA, o áudio vira texto e respostas. */
  ai: boolean;
  /** Até quando ela está parada pelo limite grátis. */
  paused: string | null;
};

export function ReviewForm({ book, before, ai, paused }: Props) {
  /** 0 é falar ou escrever, depois uma tela por pergunta, e no fim a nota. */
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<Answers>(before?.answers ?? {});
  const [adjusted, setAdjusted] = useState<number | null>(
    before && scoreFrom(before.answers) !== before.score ? before.score : null,
  );
  const [comment, setComment] = useState(before?.comment ?? "");
  const [audio, setAudio] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const [keepOld, setKeepOld] = useState(before?.hasAudio ?? false);
  const [seconds, setSeconds] = useState(0);
  const [recorder, setRecorder] = useState<MediaRecorder | null>(null);
  /** Depois do áudio, só pergunta o que ele não respondeu. */
  const [heard, setHeard] = useState(false);
  const [listening, setListening] = useState(false);
  const [error, setError] = useState("");
  const [until, setUntil] = useAiPause(paused);
  const [outside, setOutside] = useState(false);
  const [reply, setReply] = useState("");
  const [pending, start] = useTransition();
  const listens = ai && !until && audio && !recorder;
  const last = QUESTIONS.length + 1;
  const score = adjusted ?? scoreFrom(answers);

  useEffect(() => () => URL.revokeObjectURL(preview), [preview]);

  // O cronômetro para a gravação no limite, e sair da tela desliga o microfone.
  useEffect(() => {
    if (!recorder) return;
    const timer = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => {
      clearInterval(timer);
      if (recorder.state !== "inactive") recorder.stop();
      recorder.stream.getTracks().forEach((t) => t.stop());
    };
  }, [recorder]);
  useEffect(() => {
    if (recorder && seconds >= LIMIT) recorder.stop();
  }, [recorder, seconds]);

  const record = async () => {
    setError("");
    if (!navigator.mediaDevices || typeof MediaRecorder === "undefined")
      return setError("Este navegador não grava áudio. Escreva o que achou.");
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      return setError("O microfone está bloqueado. Libere nas permissões do site, ou escreva.");
    }
    const mimeType = FORMATS.find((f) => MediaRecorder.isTypeSupported(f));
    const created = new MediaRecorder(stream, { mimeType, audioBitsPerSecond: 32_000 });
    const parts: Blob[] = [];
    created.ondataavailable = (e) => parts.push(e.data);
    created.onstop = () => {
      const type = created.mimeType || mimeType || "audio/webm";
      const file = new File(parts, "opiniao", { type });
      setRecorder(null);
      if (!file.size) return setError("A gravação saiu vazia. Tente de novo.");
      setAudio(file);
      setPreview(URL.createObjectURL(file));
      setKeepOld(false);
    };
    setSeconds(0);
    created.start();
    setRecorder(created);
  };

  /** Preenche com o que uma IA entendeu e pula para a primeira pergunta sem resposta. */
  const fill = (text: string, given: Answers) => {
    setComment(text || comment);
    setAnswers(given);
    setAdjusted(null);
    setHeard(true);
    const missing = QUESTIONS.findIndex((q) => !given[q.id]);
    setStep(missing < 0 ? last : missing + 1);
  };

  const listen = async () => {
    if (!audio) return;
    setListening(true);
    setError("");
    const form = new FormData();
    form.set("audio", audio);
    form.set("title", book.title);
    try {
      const response = await fetch("/api/avaliacao/ouvir", { method: "POST", body: form });
      const data = (await response.json()) as { error?: string; text?: string; answers?: Answers; until?: string };
      if (data.text) setComment(data.text);
      if (data.until) {
        setUntil(data.until);
        setOutside(true);
      } else if (!response.ok || data.error) throw new Error(data.error);
      else fill(data.text ?? "", data.answers ?? {});
    } catch (failure) {
      setError((failure instanceof Error && failure.message) || "Não deu para ouvir o áudio agora.");
      setOutside(true);
    }
    setListening(false);
  };

  const takeReply = () => {
    const read = parseReview(reply);
    if (!read) return setError("Não achei a avaliação nesse texto. Copie a resposta inteira da IA e cole de novo.");
    setError("");
    fill(read.comment, read.answers);
  };

  const answer = (id: string, value: number | undefined) => {
    setAnswers(({ [id]: _, ...rest }) => (value ? { ...rest, [id]: value } : rest));
    setAdjusted(null);
    const missing = heard ? QUESTIONS.findIndex((q, i) => i >= step && !answers[q.id]) : step;
    setStep(missing < 0 ? last : missing + 1);
  };

  const save = () =>
    start(async () => {
      const form = new FormData();
      form.set("bookId", book.id);
      form.set("answers", JSON.stringify(answers));
      if (adjusted !== null) form.set("score", String(adjusted));
      form.set("comment", comment);
      if (audio) form.set("audio", audio);
      else if (before?.hasAudio && !keepOld) form.set("dropAudio", "1");
      const result = await saveReview(form).catch(() => ({ error: "Não deu para guardar. Confira a internet e tente de novo." }));
      if (result?.error) setError(result.error);
    });

  const problem = error && (
    <p className="error" role="alert">
      {error}
    </p>
  );
  const question = QUESTIONS[step - 1];

  return (
    <section className="reviewer">
      <progress max={last} value={step} aria-label="Andamento da avaliação" />
      {step === 0 && (
        <div className="ask" key="fala">
          <Cover title={book.title} author={book.author} url={book.coverUrl} />
          <h2>Conte como se fosse para um amigo</h2>
          <ul className="guide">
            <li>Sobre o que é, sem contar o final</li>
            <li>Do que você mais gostou, e do que não gostou</li>
            <li>Para quem você indicaria</li>
          </ul>
          {recorder ? (
            <button type="button" className="mic on" onClick={() => recorder.stop()}>
              <i aria-hidden />
              Parar, {clock(seconds)} de {clock(LIMIT)}
            </button>
          ) : (
            <button type="button" className="mic" onClick={record}>
              <svg viewBox="0 0 24 24" aria-hidden>
                <path d="M12 15a3 3 0 0 0 3-3V6a3 3 0 0 0-6 0v6a3 3 0 0 0 3 3M6 11.5a6 6 0 0 0 12 0M12 17.5V21" />
              </svg>
              {audio || keepOld ? "Gravar de novo" : "Gravar um áudio"}
            </button>
          )}
          {preview && <audio src={preview} controls />}
          {!audio && keepOld && <p className="hint">O áudio que você já mandou continua.</p>}
          {(audio || keepOld) && !recorder && (
            <button
              type="button"
              className="link"
              onClick={() => {
                setAudio(null);
                setPreview("");
                setKeepOld(false);
              }}
            >
              Tirar o áudio
            </button>
          )}
          {ai && until && <AiPaused until={until}>Você pode responder às perguntas à mão ou usar a sua própria IA.</AiPaused>}
          {listens && (
            <button type="button" className="button main" onClick={listen} disabled={listening}>
              {listening ? "Ouvindo…" : "Gerar a nota pelo áudio"}
            </button>
          )}
          <textarea
            rows={4}
            maxLength={4000}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder="Ou escreva aqui"
            aria-label="O que você achou"
          />
          {!reply && problem}
          <button type="button" className={`button ${listens ? "quiet" : "main"}`} disabled={Boolean(recorder) || listening} onClick={() => setStep(1)}>
            {audio || keepOld || comment.trim() ? "Continuar" : "Pular para as perguntas"}
          </button>
          <details className="outside" open={outside} onToggle={(e) => setOutside(e.currentTarget.open)}>
            <summary>Gerar a nota com outra IA</summary>
            <ol className="steps">
              <li className="card">
                <h2>Copie o prompt</h2>
                <CopyPrompt prompt={reviewPrompt(book, comment)} />
              </li>
              <li className="card">
                <h2>Mande para uma IA</h2>
                <p>{comment.trim() ? "A sua opinião escrita já vai no prompt." : "Mande junto o áudio, ou conte lá mesmo o que achou."}</p>
                {preview && (
                  <a className="link" href={preview} download={`opiniao.${audio?.type.includes("mp4") ? "m4a" : audio?.type.includes("ogg") ? "ogg" : "webm"}`}>
                    Baixar o áudio que gravei
                  </a>
                )}
                <Assistants />
              </li>
              <li className="card">
                <h2>Cole a resposta</h2>
                <textarea
                  rows={4}
                  value={reply}
                  spellCheck={false}
                  onChange={(e) => setReply(e.target.value)}
                  aria-label="Resposta da IA"
                  placeholder='{"texto": "Gostei muito…'
                />
                <button type="button" className="button main" disabled={!reply.trim() || Boolean(recorder)} onClick={takeReply}>
                  Usar a resposta
                </button>
                {reply && problem}
              </li>
            </ol>
          </details>
        </div>
      )}
      {question && (
        <div className="ask" key={question.id}>
          <h2>{question.text}</h2>
          <div className="options">
            {ANSWERS.map((label, i) => (
              <button key={label} type="button" aria-pressed={answers[question.id] === i + 1} onClick={() => answer(question.id, i + 1)}>
                {label}
              </button>
            ))}
          </div>
          <div className="pair">
            <button type="button" className="link" onClick={() => setStep(step - 1)}>
              Voltar
            </button>
            <button type="button" className="link" onClick={() => answer(question.id, undefined)}>
              Não se aplica
            </button>
          </div>
        </div>
      )}
      {step === last && (
        <div className="ask" key="nota">
          <h2>{score === null ? "Responda pelo menos uma pergunta" : "A sua nota"}</h2>
          {score !== null && (
            <>
              <output className="big-score">{formatScore(score)}</output>
              <input type="range" min={0} max={100} step={5} value={score} aria-label="Ajustar a nota" onChange={(e) => setAdjusted(Number(e.target.value))} />
              <p className="hint">Ela saiu das suas respostas. Arraste se quiser ajustar.</p>
            </>
          )}
          {problem}
          {score !== null && (
            <button type="button" className="button main" onClick={save} disabled={pending}>
              {pending ? "Guardando…" : "Guardar avaliação"}
            </button>
          )}
          <button type="button" className="link" onClick={() => setStep(score === null ? 1 : last - 1)}>
            Voltar
          </button>
        </div>
      )}
    </section>
  );
}
