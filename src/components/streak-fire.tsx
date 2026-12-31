import type { CSSProperties } from "react";

const FLAME = "M50 4c5 20 30 30 30 58a30 32 0 0 1-60 0c0-13 6-22 13-29 1 9 5 14 10 15C44 34 40 20 50 4z";
/** A chama cresce com os dias seguidos: uma semana, um mês, cem dias. */
const HEAT = [
  { from: 0, id: "apagada", tones: ["var(--field)", "var(--line)", "var(--card)"] },
  { from: 1, id: "brasa", tones: ["#c9502b", "#ff8a3d", "#ffd08a"] },
  { from: 7, id: "chama", tones: ["#ff5a2b", "#ff9a2e", "#ffe08a"] },
  { from: 30, id: "fogueira", tones: ["#e8321f", "#ff7a1f", "#ffd84d"] },
  { from: 100, id: "fogueira", tones: ["#2f6be8", "#4fb4ff", "#d8f3ff"] },
];

/** O foguinho da sequência, com os dias dentro. Sem sequência, ele apaga. */
export function StreakFire({ days }: { days: number }) {
  const { id, tones } = HEAT.findLast((h) => days >= h.from)!;
  const [outer, middle, core] = tones;
  return (
    <span className={`fire ${id}`} style={{ "--outer": outer, "--middle": middle, "--core": core } as CSSProperties} aria-hidden>
      {days > 0 && <i className="aura" />}
      <svg viewBox="0 0 100 100">
        {id === "fogueira" && (
          <>
            <path className="side" d="M24 40c2 9 14 14 14 28a15 16 0 0 1-30 0c0-12 13-15 16-28z" />
            <path className="side" d="M76 40c-2 9-14 14-14 28a15 16 0 0 0 30 0c0-12-13-15-16-28z" />
          </>
        )}
        <path className="outer" d={FLAME} />
        <path className="middle" d={FLAME} />
        <path className="core" d={FLAME} />
      </svg>
      {days > 0 && [0, 1, 2, 3].map((n) => <i key={n} className="ember" style={{ "--n": n } as CSSProperties} />)}
      <b className={days > 99 ? "long" : undefined}>{days}</b>
    </span>
  );
}
