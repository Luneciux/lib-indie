"use client";

import { useOptimistic, useState, useTransition } from "react";
import { markChapters } from "@/app/actions";
import { bibleBook, chapterKey, type Chapter } from "@/lib/bible";

type Item = Chapter & { done: boolean };

/** A leitura de hoje: tocar no capítulo marca, tocar de novo desmarca. */
export function ChapterChips({ chapters, label }: { chapters: Item[]; label: string }) {
  const [shown, flip] = useOptimistic(chapters, (all, key: string) => all.map((c) => (chapterKey(c) === key ? { ...c, done: !c.done } : c)));
  const [, start] = useTransition();
  const [error, setError] = useState("");
  const toggle = (c: Item) =>
    start(async () => {
      flip(chapterKey(c));
      const result = await markChapters(c.book, [c.chapter], c.done ? "desfazer" : "hoje").catch(() => ({ error: "Não deu certo. Tente de novo." }));
      setError(result.error ?? "");
    });
  return (
    <>
      <div className="chapters-today" role="group" aria-label={label}>
        {shown.map((c) => (
          <button key={chapterKey(c)} type="button" aria-pressed={c.done} onClick={() => toggle(c)}>
            <svg viewBox="0 0 24 24" aria-hidden>
              {c.done ? <path d="M5 13l4 4L19 7" /> : <circle cx="12" cy="12" r="8" />}
            </svg>
            {bibleBook(c.book)!.name} {c.chapter}
          </button>
        ))}
      </div>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </>
  );
}
