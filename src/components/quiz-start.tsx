"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { formatReturn } from "@/lib/dates";
import { parseQuiz, type Draft } from "@/lib/quiz-import";
import { Assistants, CopyPrompt } from "./outside-ai";
import { draftKey, QuizWriter } from "./quiz-writer";
import { Sheet } from "./sheet";

type Props = {
  bookId: string;
  chapter: number;
  prompt: string;
  /** A IA do app está ligada e ainda não disse que não conhece o livro. */
  ai: boolean;
  unknown: boolean;
};

const Way = ({ title, text }: { title: string; text: string }) => (
  <span>
    <b>{title}</b>
    <small>{text}</small>
  </span>
);

/** Ainda não há quiz: quem chegou primeiro escolhe como criar. */
export function QuizStart({ bookId, chapter, prompt, ai, unknown }: Props) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [draft, setDraft] = useState(false);
  const [pending, start] = useTransition();
  const what = chapter ? "este capítulo" : "este livro";
  useEffect(() => {
    try {
      setDraft(localStorage.getItem(draftKey(bookId, chapter)) !== null);
    } catch {
      // Sem acesso ao armazenamento, não há rascunho.
    }
  }, [bookId, chapter]);
  const make = () =>
    start(async () => {
      setError("");
      try {
        const response = await fetch("/api/quiz", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ livro: bookId, capitulo: chapter }) });
        const data = (await response.json()) as { error?: string; until?: string };
        if (data.until) return setError(`O limite grátis da IA do app acabou e volta ${formatReturn(new Date(data.until))}. Você pode criar de outro jeito agora.`);
        if (data.error) return setError(data.error);
        router.refresh();
      } catch {
        setError("Não deu para criar o quiz. Confira a internet e tente de novo.");
      }
    });
  return (
    <section className="quiz-start">
      <h2>{unknown ? `A IA do app não conhece bem ${what}` : `Ninguém criou o quiz d${what} ainda`}</h2>
      <p>{unknown ? "Em vez de inventar, ela deixou em branco. Você já leu, então pode criar as perguntas." : "Escolha como criar. As perguntas valem para todo mundo que ler."}</p>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <div className="quiz-ways">
        {ai && !unknown && (
          <button type="button" className="quiz-way" disabled={pending} onClick={make}>
            <Way title={pending ? "Criando as perguntas…" : "A IA do app cria"} text={chapter ? "Você responde logo depois. Com 3 em 5 você passa, e dá para tentar de novo." : "Você responde logo depois, uma vez só."} />
          </button>
        )}
        <Sheet title="Criar com outra IA" trigger={<Way title="Outra IA cria" text="Leve o prompt pronto para o Gemini, o ChatGPT ou o Claude e cole a resposta aqui." />} triggerClass="quiz-way">
          <Outside bookId={bookId} chapter={chapter} prompt={prompt} draft={draft} onDraft={setDraft} />
        </Sheet>
        <Sheet title="Escrever o quiz" trigger={<Way title={draft ? "Continuar as suas perguntas" : "Eu escrevo as perguntas"} text={draft ? "O rascunho está guardado neste aparelho." : "De 3 a 5, com uma resposta certa e três erradas."} />} triggerClass="quiz-way">
          <QuizWriter bookId={bookId} chapter={chapter} onDraft={setDraft} />
        </Sheet>
      </div>
      <p className="hint">
        Com outra IA ou escrevendo, você vê as respostas, então não responde a este quiz nem ganha pontos por ele. {chapter ? "O capítulo" : "O livro"} também não segura a sua platina.
      </p>
    </section>
  );
}

/** Leva o pedido a uma IA de fora e traz a resposta para conferir antes de publicar. */
function Outside({ bookId, chapter, prompt, draft, onDraft }: { bookId: string; chapter: number; prompt: string; draft: boolean; onDraft: (kept: boolean) => void }) {
  const [reply, setReply] = useState("");
  const [error, setError] = useState("");
  const [read, setRead] = useState<Draft[] | null>(null);
  if (read) return <QuizWriter bookId={bookId} chapter={chapter} initial={read} onDraft={onDraft} />;
  const take = () => {
    const found = parseQuiz(reply);
    if (found?.length) return setRead(found);
    setError(found ? "Essa IA disse que não conhece bem o livro. Conte a ela do que ele trata, tente outra ou escreva as perguntas." : "Não achei perguntas nessa resposta. Copie a resposta inteira da IA e cole de novo.");
  };
  return (
    <ol className="steps">
      <li className="card">
        <h2>Copie o prompt</h2>
        <CopyPrompt prompt={prompt} />
      </li>
      <li className="card">
        <h2>Mande para uma IA</h2>
        <p>Cole o prompt em uma conversa nova.</p>
        <Assistants />
      </li>
      <li className="card">
        <h2>Cole a resposta</h2>
        <textarea rows={4} value={reply} spellCheck={false} onChange={(e) => setReply(e.target.value)} aria-label="Resposta da IA" placeholder='{"perguntas": [{"pergunta": "…' />
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <button type="button" className="button main" disabled={!reply.trim()} onClick={take}>
          Conferir as perguntas
        </button>
        <p className="hint">{draft ? "As perguntas coladas entram no lugar do seu rascunho." : "Nada é publicado antes de você conferir."}</p>
      </li>
    </ol>
  );
}
