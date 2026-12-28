import { choicesFor, type Choice, type Near } from "@/lib/near";
import { Cover } from "./cover";

type Work = { title: string; author: string; coverUrl?: string | null };

/** Os dois parecidos lado a lado. */
export function Versus({ near, book }: { near: Near; book: Work }) {
  const inList = "index" in near.from;
  const side = (label: string, work: Work) => (
    <div>
      <small>{label}</small>
      <Cover title={work.title} author={work.author} url={work.coverUrl ?? null} />
      <b>{work.title}</b>
      <span>{work.author || "Sem autor"}</span>
    </div>
  );
  return (
    <div className="versus">
      {side("index" in near.from ? "Primeiro" : near.from.mine ? "Na sua estante" : `De ${near.from.owner}`, near)}
      {side(inList ? "Segundo" : "Chegando agora", book)}
    </div>
  );
}

export function NearChoices({ near, choice, onChoose }: { near: Near; choice?: Choice; onChoose: (choice: Choice) => void }) {
  return (
    <div className="near-choices" role="group" aria-label="O que fazer com os dois">
      {choicesFor(near).map((c) => (
        <button key={c.value} type="button" aria-pressed={choice === c.value} onClick={() => onChoose(c.value)}>
          {c.label}
        </button>
      ))}
    </div>
  );
}
