"use client";

import { useState } from "react";
import { saveGoal } from "@/app/actions";
import { ActionForm } from "./action-form";

type Props = {
  bookId: string;
  units: readonly { id: string; label: string; many: string; start: number; max: number }[];
  current?: { unit: string; perDay: number; chapters: number; names: string[]; done: number };
};

/** Quanto ler por dia e, se o livro for por capítulos, quantos ele tem. */
export function GoalForm({ bookId, units, current }: Props) {
  const [id, setId] = useState(current?.unit ?? "capitulos");
  const unit = units.find((u) => u.id === id)!;
  const byChapter = id === "capitulos";
  return (
    <ActionForm action={saveGoal} submit={current ? "Salvar meta" : "Criar meta"} hidden={{ bookId, unit: id }}>
      <div className="chips wrap" role="group" aria-label="A meta é em">
        {units.map((u) => (
          <button key={u.id} type="button" aria-pressed={u.id === id} onClick={() => setId(u.id)}>
            {u.label}
          </button>
        ))}
      </div>
      <label>
        Quantos {unit.many} por dia
        <input key={id} name="perDay" type="number" inputMode="numeric" min={1} max={unit.max} defaultValue={current?.unit === id ? current.perDay : unit.start} required />
      </label>
      <div className="answers">
        <label>
          {byChapter ? "Capítulos do livro" : "Capítulos (opcional)"}
          <input name="chapters" type="number" inputMode="numeric" min={byChapter ? 1 : 0} max={300} defaultValue={current?.chapters || ""} />
        </label>
        <label>
          Já li até o
          <input name="done" type="number" inputMode="numeric" min={0} max={300} defaultValue={current?.done ?? 0} />
        </label>
      </div>
      <details>
        <summary>Colar os nomes dos capítulos</summary>
        <label>
          Um por linha. O total sai daqui.
          <textarea name="names" rows={6} defaultValue={current?.names.join("\n")} />
        </label>
      </details>
    </ActionForm>
  );
}
