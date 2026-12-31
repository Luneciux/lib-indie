import type { CSSProperties } from "react";
import { AXES } from "@/lib/reader-traits";
import type { Reader } from "@/lib/reader-type";

/** Menos que isto, o gosto ainda não pende para lado nenhum. */
const SLIGHT = 0.08;

/** O retrato do leitor: o tipo, a mistura de famílias, os seis medidores e os estilos. */
export function ReaderPortrait({ reader }: { reader: Reader }) {
  return (
    <div className="portrait">
      <div className="quiz-type" style={{ "--tone": `var(--${reader.tone})` } as CSSProperties}>
        <small>Seu tipo de leitor</small>
        <b>{reader.name}</b>
        <p>{reader.text}</p>
      </div>
      {reader.mix.length > 1 && (
        <div>
          <small>A sua mistura</small>
          <div className="mix" aria-hidden>
            {reader.mix.map((m) => (
              <i key={m.name} style={{ "--tone": `var(--${m.tone})`, flexGrow: m.percent } as CSSProperties} />
            ))}
          </div>
          <ul className="mix-names">
            {reader.mix.map((m) => (
              <li key={m.name} style={{ "--tone": `var(--${m.tone})` } as CSSProperties}>
                {m.name} <b>{m.percent}%</b>
              </li>
            ))}
          </ul>
        </div>
      )}
      {!reader.empty && (
        <div>
          <small>O que prende você</small>
          <ul className="meters">
            {AXES.map((a, i) => {
              const v = reader.traits[i]!;
              const side = Math.abs(v) < SLIGHT ? 0 : Math.sign(v);
              return (
                <li key={a.key} style={{ "--at": `${50 + v * 50}%` } as CSSProperties}>
                  <span data-on={side < 0 || undefined}>{a.left}</span>
                  <span data-on={side > 0 || undefined}>{a.right}</span>
                  <i aria-hidden />
                </li>
              );
            })}
          </ul>
        </div>
      )}
      {reader.styles.length > 0 && (
        <div>
          <small>Seus estilos</small>
          <div className="chips wrap">
            {reader.styles.map((s) => (
              <span key={s}>{s}</span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
