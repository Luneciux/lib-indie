import type { CSSProperties } from "react";

type Props = { icon: string; tone: string; /** Sem nível, a badge ainda não foi ganha. */ level?: number };

/** O desenho de uma badge. */
export function Medal({ icon, tone, level = 1 }: Props) {
  return (
    <span className={level ? "medal" : "medal off"} style={{ "--tone": `var(--${tone})` } as CSSProperties} aria-hidden>
      <svg viewBox="0 0 24 24">
        <path d={icon} />
      </svg>
      {level > 1 && <b>{level}</b>}
    </span>
  );
}
