import type { CSSProperties } from "react";

/** "Olá, Josué", com as letras subindo uma a uma. */
export function Greeting({ name }: { name: string }) {
  const text = `Olá, ${name.trim().split(/\s+/)[0]}`;
  return (
    <>
      <span className="sr">{text}</span>
      <span className="greeting" aria-hidden>
        {[...text].map((letter, i) => (
          <span key={i} style={{ "--i": i } as CSSProperties}>
            {letter}
          </span>
        ))}
      </span>
    </>
  );
}
