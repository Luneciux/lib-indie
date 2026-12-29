"use client";

import { useState } from "react";
import { clockKey, elapsed, formatClock, limitOf, MODES, modeOf, nextBlock, pause, resume, startClock } from "@/lib/focus-clock";
import { useClock } from "./use-clock";
import { BackArrow } from "./way-back";

const CIRCLE = 2 * Math.PI * 47;
const HINTS: Record<string, string> = { "25": "25 e 5", "15": "15 e 3", "50": "50 e 10", livre: "Sem fim" };

/** Um pomodoro sozinho na tela. Nada do que acontece aqui é salvo como leitura. */
export function Pomodoro() {
  const { clock, now, change, allowSound } = useClock(clockKey("pomodoro"));
  const [mode, setMode] = useState(MODES[0]!.id);
  const shown = clock ?? { ...startClock("", mode, "", 0), since: null };
  const free = modeOf(shown).focus === null;
  const gone = elapsed(shown, now);
  const waiting = shown.phase === "espera";
  const share = waiting ? 1 : free ? (gone % 3_600_000) / 3_600_000 : gone / limitOf(shown);
  const time = waiting ? 0 : free ? gone : limitOf(shown) - gone + (clock && gone > 0 ? 999 : 0);
  const act = () => {
    allowSound();
    const at = Date.now();
    if (!clock) change(startClock("pomodoro", mode, "", at));
    else if (clock.phase !== "foco") change(nextBlock(clock, at));
    else change(clock.since === null ? resume(clock, at) : pause(clock, at));
  };
  return (
    <main className={`focus pomodoro ${shown.phase}`}>
      <header>
        <BackArrow href="/" />
        <h1>{shown.phase === "pausa" ? "Pausa" : waiting ? "Acabou" : "Pomodoro"}</h1>
      </header>
      <div className="dial">
        <svg viewBox="0 0 100 100" aria-hidden>
          <circle cx="50" cy="50" r="47" />
          <circle cx="50" cy="50" r="47" strokeDasharray={CIRCLE} strokeDashoffset={CIRCLE * (1 - share)} />
        </svg>
        <p className="focus-time" role="timer">
          {formatClock(Math.min(time, free ? time : limitOf(shown)))}
        </p>
      </div>
      {clock ? (
        <p className="focus-title">{free || !clock.blocks ? "" : clock.blocks === 1 ? "1 bloco completo" : `${clock.blocks} blocos completos`}</p>
      ) : (
        <div className="chips wrap" role="group" aria-label="Minutos de foco e de pausa">
          {MODES.map((m) => (
            <button key={m.id} type="button" aria-pressed={m.id === mode} onClick={() => setMode(m.id)}>
              {HINTS[m.id]}
            </button>
          ))}
        </div>
      )}
      <div className="focus-actions">
        {clock && (
          <button type="button" className="button quiet" onClick={() => change(null)}>
            Zerar
          </button>
        )}
        <button type="button" className="button main" onClick={act}>
          {!clock ? "Começar" : clock.phase === "pausa" ? "Pular a pausa" : waiting ? "Mais um" : clock.since === null ? "Continuar" : "Parar"}
        </button>
      </div>
    </main>
  );
}
