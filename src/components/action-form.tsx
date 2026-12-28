"use client";

import { useActionState, type ReactNode } from "react";
import type { Result } from "@/app/actions";

type Props = {
  action: (previous: Result, form: FormData) => Promise<Result>;
  submit: string;
  pendingLabel?: string;
  tone?: "main" | "quiet" | "danger";
  hidden?: Record<string, string>;
  children?: ReactNode;
};

export function ActionForm({ action, submit, pendingLabel, tone = "main", hidden = {}, children }: Props) {
  const [state, formAction, pending] = useActionState(action, {});
  return (
    <form action={formAction} className="form">
      {Object.entries(hidden).map(([name, value]) => (
        <input key={name} type="hidden" name={name} value={value} />
      ))}
      {children}
      {state.error && (
        <p className="error" role="alert">
          {state.error}
        </p>
      )}
      <button className={`button ${tone}`} disabled={pending}>
        {pending ? (pendingLabel ?? "Salvando…") : submit}
      </button>
    </form>
  );
}
