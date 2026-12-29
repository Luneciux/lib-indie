"use client";

import { useState, useTransition } from "react";
import { saveReview } from "@/app/actions";
import { MAX_AUDIO } from "@/lib/audio";
import { ANSWERS, formatScore, questionsFor, scoreFrom, type Answers, type Extra } from "@/lib/review-score";
import { parseReview, reviewPrompt } from "@/lib/review-import";
import { AudioButtons, DownloadAudio, useAudioInput } from "./audio-input";
import { AiPaused, Assistants, CopyPrompt, useAiPause } from "./outside-ai";

const LIMIT = 120;
/** Com menos letras que isso não dá para tirar perguntas de um texto. */
const ENOUGH = 40;

type Props = {
  book: { id: string; title: string; author: string; coverUrl: string | null };
  before?: { answers: Answers; questions: Extra[]; score: number | null; comment: string; hasAudio: boolean };
  /** Com IA, o que a pessoa conta vira perguntas sobre o que ela contou. */
  ai: boolean;
  /** Até quando ela está parada pelo limite grátis. */
  paused: string | null;
};

export function ReviewForm({ book, before, ai, paused }: Props) {
  /** 0 é a tela em que dá para avaliar e salvar de uma vez. As perguntas são opcionais: uma tela cada, e no fim a nota. */
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<Answers>(before?.answers ?? {});
  const [extras, setExtras] = useState<Extra[]>(before?.questions ?? []);
  /** A ordem fica parada enquanto a pessoa responde. */
  const [asked, setAsked] = useState(() => questionsFor(before?.answers ?? {}, before?.questions ?? []));
  const [adjusted, setAdjusted] = useState<number | null>(
    before && before.score !== null && scoreFrom(before.answers, before.questions) !== before.score ? before.score : null,
  );
  const [comment, setComment] = useState(before?.comment ?? "");
  const [keepOld, setKeepOld] = useState(before?.hasAudio ?? false);
  /** Depois da IA, só pergunta o que a pessoa ainda não respondeu. */
  const [heard, setHeard] = useState(false);
  const [listening, setListening] = useState(false);
  const [error, setError] = useState("");
  const [until, setUntil] = useAiPause(paused);
  const [outside, setOutside] = useState(false);
  const [reply, setReply] = useState("");
  const [pending, start] = useTransition();
  const input = useAudioInput({ limit: LIMIT, maxSize: MAX_AUDIO, onAudio: () => setKeepOld(false), onError: setError });
  const { audio, recording } = input;
  const listens = ai && !until && !recording && (audio !== null || comment.trim().length >= ENOUGH);
  const last = asked.length + 1;
  const score = adjusted ?? scoreFrom(answers, extras);
  const nothing = score === null && !comment.trim() && !audio && !keepOld;

  /** Preenche com o que uma IA entendeu e pula para a primeira pergunta sem resposta. */
  const fill = (text: string, given: Answers, questions: Extra[]) => {
    const list = questionsFor(given, questions);
    setComment(text || comment);
    setAnswers(given);
    setExtras(questions);
    setAsked(list);
    setAdjusted(null);
    setHeard(true);
    const missing = list.findIndex((q) => !given[q.id]);
    setStep(missing < 0 ? list.length + 1 : missing + 1);
  };

  const listen = async () => {
    setListening(true);
    setError("");
    const form = new FormData();
    if (audio) form.set("audio", audio);
    else form.set("notes", comment);
    form.set("title", book.title);
    try {
      const response = await fetch("/api/avaliacao/ouvir", { method: "POST", body: form });
      const data = (await response.json()) as { error?: string; text?: string; answers?: Answers; questions?: Extra[]; until?: string };
      if (data.text) setComment(data.text);
      if (data.until) {
        setUntil(data.until);
        setOutside(true);
      } else if (!response.ok || data.error) throw new Error(data.error);
      else fill(data.text ?? "", data.answers ?? {}, data.questions ?? []);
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
    fill(read.comment, read.answers, read.questions);
  };

  const answer = (id: string, value: number | undefined) => {
    setAnswers(({ [id]: _, ...rest }) => (value ? { ...rest, [id]: value } : rest));
    setAdjusted(null);
    const missing = heard ? asked.findIndex((q, i) => i >= step && !answers[q.id]) : step;
    setStep(missing < 0 ? last : missing + 1);
  };

  const save = () =>
    start(async () => {
      const form = new FormData();
      form.set("bookId", book.id);
      form.set("answers", JSON.stringify(answers));
      form.set("questions", JSON.stringify(extras));
      if (adjusted !== null) form.set("score", String(adjusted));
      form.set("comment", comment);
      if (audio) form.set("audio", audio);
      else if (before?.hasAudio && !keepOld) form.set("dropAudio", "1");
      const result = await saveReview(form).catch(() => ({ error: "Não deu para salvar. Confira a internet e tente de novo." }));
      if (result?.error) setError(result.error);
    });

  const problem = error && (
    <p className="error" role="alert">
      {error}
    </p>
  );
  const question = asked[step - 1];
  const slider = (
    <input
      type="range"
      min={0}
      max={100}
      step={5}
      value={score ?? 50}
      className={score === null ? "unset" : undefined}
      aria-label="A sua nota"
      aria-valuetext={score === null ? "Sem nota" : formatScore(score)}
      onChange={(e) => setAdjusted(Number(e.target.value))}
      // Tocar bem onde a bolinha já está não conta como mudança, mas é uma nota.
      onClick={(e) => setAdjusted(Number(e.currentTarget.value))}
    />
  );
  const saveButton = (
    <button type="button" className="button main" onClick={save} disabled={pending || recording || listening || nothing}>
      {pending ? "Salvando…" : "Salvar avaliação"}
    </button>
  );

  return (
    <section className="reviewer">
      {step > 0 && <progress max={last} value={step} aria-label="Andamento das perguntas" />}
      {step === 0 && (
        <div className="ask" key="fala">
          <h2>A sua nota</h2>
          <output className="big-score small">{score === null ? "–" : formatScore(score)}</output>
          {slider}
          {score === null ? (
            <p className="hint">Arraste para dar a nota, ou deixe sem.</p>
          ) : (
            <button
              type="button"
              className="link"
              onClick={() => {
                setAdjusted(null);
                setAnswers({});
                setExtras([]);
                setAsked(questionsFor({}, []));
              }}
            >
              Tirar a nota
            </button>
          )}
          <textarea
            rows={5}
            maxLength={4000}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder="Escreva o que você achou, do seu jeito"
            aria-label="O que você achou"
          />
          {!reply && problem}
          {saveButton}
        </div>
      )}
      {step === 0 && (
        <div className="ask extra" key="ajuda">
          <h2>Se quiser, fale ou responda perguntas</h2>
          <AudioButtons input={input} again={Boolean(audio) || keepOld} disabled={listening} />
          {!audio && keepOld && <p className="hint">O áudio que você já mandou continua.</p>}
          {(audio || keepOld) && !recording && (
            <button
              type="button"
              className="link"
              onClick={() => {
                input.clear();
                setKeepOld(false);
              }}
            >
              Tirar o áudio
            </button>
          )}
          {audio && !recording && <p className="hint">O áudio vai junto quando você salvar.</p>}
          {ai && until && <AiPaused until={until}>Você pode avaliar à mão ou usar a sua própria IA.</AiPaused>}
          {listens && (
            <button type="button" className="button quiet" onClick={listen} disabled={listening}>
              {listening ? (audio ? "Ouvindo…" : "Lendo…") : `Gerar perguntas pelo ${audio ? "áudio" : "texto"}`}
            </button>
          )}
          <button
            type="button"
            className="button quiet"
            disabled={recording || listening}
            onClick={() => {
              setHeard(false);
              setStep(1);
            }}
          >
            Responder perguntas para chegar na nota
          </button>
          <details className="outside" open={outside} onToggle={(e) => setOutside(e.currentTarget.open)}>
            <summary>Gerar as perguntas com outra IA</summary>
            <ol className="steps">
              <li className="card">
                <h2>Copie o prompt</h2>
                <CopyPrompt prompt={reviewPrompt(book, comment)} />
              </li>
              <li className="card">
                <h2>Mande para uma IA</h2>
                <p>{comment.trim() ? "A sua opinião escrita já vai no prompt." : "Mande junto o áudio, ou conte lá mesmo o que achou."}</p>
                <DownloadAudio input={input} />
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
                <button type="button" className="button main" disabled={!reply.trim() || recording} onClick={takeReply}>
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
          {extras.some((q) => q.id === question.id) && <p className="hint">Sobre o que você contou</p>}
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
            <button type="button" className="link" onClick={() => setStep(0)}>
              Sair das perguntas
            </button>
          </div>
        </div>
      )}
      {step === last && (
        <div className="ask" key="nota">
          <h2>{score === null ? "Sem respostas, sem nota" : "A sua nota"}</h2>
          {score !== null && (
            <>
              <output className="big-score">{formatScore(score)}</output>
              {slider}
              <p className="hint">Ela saiu das suas respostas. Arraste se quiser ajustar.</p>
            </>
          )}
          {problem}
          {score !== null && saveButton}
          <div className="pair">
            <button type="button" className="link" onClick={() => setStep(last - 1)}>
              Voltar
            </button>
            <button type="button" className="link" onClick={() => setStep(0)}>
              Mudar o texto
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
