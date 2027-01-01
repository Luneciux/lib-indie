"use client";

import { useState, type ReactNode } from "react";

/** Uma grade só, com um botão para ver um assunto de cada vez. */
export function Pick({ groups, items, label }: { groups: { id: string; title: string }[]; items: { id: string; group: string; done: boolean; node: ReactNode }[]; label: string }) {
  const [only, setOnly] = useState("");
  const shown = items.filter((i) => !only || i.group === only);
  const all = [{ id: "", title: "Todas" }, ...groups];
  return (
    <>
      <div className="chips" role="group" aria-label={label}>
        {all.map((g) => (
          <button key={g.id} type="button" aria-pressed={only === g.id} onClick={() => setOnly(g.id)}>
            {g.title}
          </button>
        ))}
      </div>
      <section className="group">
        <h2>
          {all.find((g) => g.id === only)!.title}, {shown.filter((i) => i.done).length} de {shown.length}
        </h2>
        <ul className="badges">
          {shown.map((i) => (
            <li key={i.id}>{i.node}</li>
          ))}
        </ul>
      </section>
    </>
  );
}
