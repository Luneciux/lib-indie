import type { CheckinResult } from "@/app/actions";
import { LevelMedal } from "./level-tile";
import Link from "next/link";
import { Medal } from "./medal";

/** O que aparece depois do check-in: a sequência, o XP, o nível novo e as badges que vieram com ele. */
export function Celebration({ result }: { result: CheckinResult }) {
  const { streak = 0, badges = [], points = 0, levelUp, goalMet } = result;
  return (
    <div className="celebration" role="status">
      <p className="big-score">{streak || "✓"}</p>
      <h2>{streak > 1 ? `${streak} dias seguidos lendo` : streak === 1 ? "Primeiro dia da sequência" : "Check-in feito"}</h2>
      {(goalMet || points > 0) && <p>{[goalMet && "Meta do dia batida", points > 0 && `+${points} XP`].filter(Boolean).join(", ")}</p>}
      {levelUp && (
        <p className="level-up">
          <LevelMedal level={levelUp} />
          <b>Subiu para o nível {levelUp}</b>
        </p>
      )}
      {badges.length > 0 && (
        <>
          <p>{badges.length === 1 ? "Você ganhou uma badge" : `Você ganhou ${badges.length} badges`}</p>
          <ul className="won">
            {badges.map((b) => (
              <li key={b.id + b.name}>
                <Link href={`/perfil/badges/compartilhar?badge=${b.id}`}>
                  <Medal icon={b.icon} tone={b.tone} />
                  <b>{b.name}</b>
                </Link>
              </li>
            ))}
          </ul>
          <p className="hint">Toque em uma para compartilhar.</p>
        </>
      )}
    </div>
  );
}
