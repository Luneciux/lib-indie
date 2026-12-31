import type { CSSProperties } from "react";
import { STAGES, stageOf } from "@/lib/badges";
import type { getActivity } from "@/lib/profile-activity";
import { Sheet } from "./sheet";

const FLAME = "M50 4c5 20 30 30 30 58a30 32 0 0 1-60 0c0-13 6-22 13-29 1 9 5 14 10 15C44 34 40 20 50 4z";
const STAR = "M50 6l12.5 27.5 30 3.5-22.2 20.5 6 29.6L50 72.3 23.7 87.1l6-29.6L7.5 37l30-3.5z";
const HEAT = {
  brasa: ["#c9502b", "#ff8a3d", "#ffd08a"],
  chama: ["#ff5a2b", "#ff9a2e", "#ffe08a"],
  fogueira: ["#e8321f", "#ff7a1f", "#ffd84d"],
  estrela: ["#ffb400", "#ffcf3f", "#fff0b0"],
  cometa: ["#2f9be8", "#6fd0ff", "#e2f6ff"],
  supernova: ["#a55bff", "#ff8fd0", "#fff0fa"],
};

/** O fogo do nível: começa brasa, cresce, e do nível 10 em diante vira estrela. */
export function LevelFire({ level }: { level: number }) {
  const { id } = stageOf(level);
  const [outer, middle, core] = HEAT[id];
  const star = id === "estrela" || id === "cometa" || id === "supernova";
  const shape = star ? STAR : FLAME;
  return (
    <span className={`fire ${id}`} style={{ "--outer": outer, "--middle": middle, "--core": core } as CSSProperties} aria-hidden>
      <i className="aura" />
      <svg viewBox="0 0 100 100">
        {id === "fogueira" && (
          <>
            <path className="side" d="M24 40c2 9 14 14 14 28a15 16 0 0 1-30 0c0-12 13-15 16-28z" />
            <path className="side" d="M76 40c-2 9-14 14-14 28a15 16 0 0 0 30 0c0-12-13-15-16-28z" />
          </>
        )}
        {id === "supernova" && <path className="rays" d="M50-8v116M-8 50h116M9 9l82 82M91 9L9 91" />}
        {id === "cometa" && <path className="tail" d="M24 58L-2 92M38 74L18 104M16 40L-6 66" />}
        <path className="outer" d={shape} />
        <path className="middle" d={shape} />
        <path className="core" d={shape} />
      </svg>
      {[0, 1, 2, 3].map((n) => (
        <i key={n} className="ember" style={{ "--n": n } as CSSProperties} />
      ))}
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
            <LevelFire level={level} />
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
        <LevelFire level={level} />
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
            <LevelFire level={s.from} />
            <b>{s.name}</b>
            <small>Nível {s.from}</small>
          </li>
        ))}
      </ol>
    </Sheet>
  );
}
