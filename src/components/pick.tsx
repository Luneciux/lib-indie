"use client";

import { Fragment, useState, type ReactNode } from "react";

/** Vários blocos em uma tela longa, com um botão para ver só um deles. */
export function Pick({ groups, label }: { groups: { id: string; title: string; node: ReactNode }[]; label: string }) {
  const [only, setOnly] = useState("");
  return (
    <>
      <div className="chips" role="group" aria-label={label}>
        {[{ id: "", title: "Todas" }, ...groups].map((g) => (
          <button key={g.id} type="button" aria-pressed={only === g.id} onClick={() => setOnly(g.id)}>
            {g.title}
          </button>
        ))}
      </div>
      {groups.map((g) => (!only || g.id === only) && <Fragment key={g.id}>{g.node}</Fragment>)}
    </>
  );
}
