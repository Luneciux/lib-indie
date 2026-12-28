"use client";

import { useState } from "react";

type Props = {
  label: string;
  /** Com nome, o número vai junto com o formulário. */
  name?: string;
  initial?: number;
  max?: number;
  value?: number;
  onChange?: (value: number) => void;
};

/** Um número pequeno, com botões de menos e mais. */
export function Stepper({ label, name, initial = 1, max = 20, value: given, onChange }: Props) {
  const [own, setOwn] = useState(initial);
  const value = given ?? own;
  const set = (next: number) => {
    setOwn(next);
    onChange?.(next);
  };
  return (
    <div className="stepper" role="group" aria-label={label}>
      <span>{label}</span>
      <button type="button" aria-label="Menos" disabled={value <= 1} onClick={() => set(value - 1)}>
        <svg viewBox="0 0 24 24" aria-hidden>
          <path d="M6 12h12" />
        </svg>
      </button>
      <output aria-live="polite">{value}</output>
      <button type="button" aria-label="Mais" disabled={value >= max} onClick={() => set(value + 1)}>
        <svg viewBox="0 0 24 24" aria-hidden>
          <path d="M6 12h12M12 6v12" />
        </svg>
      </button>
      {name && <input type="hidden" name={name} value={value} />}
    </div>
  );
}
