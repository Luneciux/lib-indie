"use client";

import { useSyncExternalStore } from "react";

const OPTIONS = { sistema: "Igual ao celular", claro: "Claro", escuro: "Escuro" };

const read = () => localStorage.getItem("tema") ?? "sistema";
const subscribe = (notify: () => void) => {
  window.addEventListener("tema", notify);
  return () => window.removeEventListener("tema", notify);
};

export function ThemePicker() {
  const current = useSyncExternalStore(subscribe, read, () => "sistema");
  const choose = (value: string) => {
    localStorage.setItem("tema", value);
    window.dispatchEvent(new Event("tema"));
  };
  return (
    <div className="chips wrap" role="group" aria-label="Aparência">
      {Object.entries(OPTIONS).map(([key, label]) => (
        <button type="button" key={key} aria-pressed={current === key} onClick={() => choose(key)}>
          {label}
        </button>
      ))}
    </div>
  );
}
