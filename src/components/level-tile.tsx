import type { CSSProperties } from "react";
import { STAGES, stageOf } from "@/lib/badges";
import type { getActivity } from "@/lib/profile-activity";
import { Sheet } from "./sheet";

/** Uma borda com pontas em volta do centro. */
const edge = (points: number, inner: number) =>
  Array.from({ length: points * 2 }, (_, i) => {
    const [r, a] = [i % 2 ? inner : 36, (Math.PI * i) / points];
    return `${(50 + r * Math.sin(a)).toFixed(1)},${(62 - r * Math.cos(a)).toFixed(1)}`;
  }).join(" ");
const [ROUND, WAVY, SHARP] = [edge(40, 36), edge(16, 32.5), edge(12, 28)];

/** Borda, metal, brilho e fita de cada fase. */
const LOOK = {
  bronze: [ROUND, "#a85f2e", "#e39a5f", "#ffd9b5", "#d9482b"],
  prata: [ROUND, "#8b95a3", "#c3ccd6", "#f4f7fa", "#3f7fd0"],
  ouro: [WAVY, "#d98e00", "#ffc629", "#fff0b0", "#e0452c"],
  esmeralda: [WAVY, "#0f8a5f", "#3fd096", "#d4fbe8", "#ffb400"],
  rubi: [SHARP, "#b3173f", "#ff5c7f", "#ffdde5", "#ffb400"],
  diamante: [SHARP, "#4a86e8", "#8fd8ff", "#f0fbff", "#a55bff"],
};

/** A medalha do nível: o metal, a borda e a fita mudam conforme a pessoa sobe. */
export function LevelMedal({ level }: { level: number }) {
  const { id } = stageOf(level);
  const [shape, rim, metal, face, ribbon] = LOOK[id];
  return (
    <span className="level-medal" aria-hidden>
      <svg viewBox="0 0 100 100">
        <path fill={ribbon} d="M22 0h22l14 30-18 10z" />
        <path fill={`color-mix(in srgb, ${ribbon} 78%, #000)`} d="M78 0H56L42 30l18 10z" />
        <polygon fill={rim} points={shape} />
        <circle fill={metal} cx="50" cy="62" r="27.5" />
        <circle fill={face} cx="50" cy="62" r="21.5" />
      </svg>
      <i />
      <b>{level}</b>
    </span>
  );
}

type Props = Pick<Awaited<ReturnType<typeof getActivity>>, "level" | "points" | "xp"> & { /** Quando é o perfil de outra pessoa. */ name?: string };

/** O nível da pessoa no perfil, com o que falta para o próximo. Tocar conta de onde vem o XP. */
export function LevelTile({ level: { level, from, to }, points, xp, name }: Props) {
  const stage = stageOf(level);
  const left = (to - points).toLocaleString("pt-BR");
  const bar = (
    <span className="xp-bar">
      <i style={{ width: `${((points - from) / (to - from)) * 100}%` }} />
    </span>
  );
  return (
    <Sheet
      title={name ? `Nível de ${name}` : "Seu nível"}
      triggerClass="card level-tile"
      triggerLabel={`Nível ${level}, ${points.toLocaleString("pt-BR")} XP. Faltam ${left} para o nível ${level + 1}. Ver de onde vem o XP`}
      trigger={
        <>
          <span className="level-top">
            <LevelMedal level={level} />
            <span>
              <b>Nível {level}</b>
              <small>{points.toLocaleString("pt-BR")} XP</small>
            </span>
          </span>
          {bar}
          <small>
            Faltam {left} XP
          </small>
        </>
      }
    >
      <div className="level-now">
        <LevelMedal level={level} />
        <h3>{stage.name}</h3>
        {bar}
        <p className="hint">
          {points.toLocaleString("pt-BR")} XP. Faltam {left} para o nível {level + 1}.
        </p>
      </div>
      <ul className="xp-from">
        {xp.map((x) => (
          <li key={x.label}>
            <span>
              <b>{x.label}</b>
              <small>+{x.each} XP cada</small>
            </span>
            <strong>{x.sum.toLocaleString("pt-BR")} XP</strong>
          </li>
        ))}
      </ul>
      <ol className="stages" aria-label="Fases do nível">
        {STAGES.map((s) => (
          <li key={s.id} className={level < s.from ? "later" : undefined} aria-current={s.id === stage.id ? "step" : undefined}>
            <LevelMedal level={s.from} />
            <b>{s.name}</b>
            <small>Nível {s.from}</small>
          </li>
        ))}
      </ol>
    </Sheet>
  );
}
