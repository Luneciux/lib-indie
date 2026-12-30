"use client";

import { useActionState, type ReactNode } from "react";
import type { Result } from "@/app/actions";
import { useCloseSheet } from "./sheet";

type Props = {
  action: (previous: Result, form: FormData) => Promise<Result>;
  submit: string;
  pendingLabel?: string;
  tone?: "main" | "quiet" | "danger";
  hidden?: Record<string, string>;
  disabled?: boolean;
  /** Completa o formulário no aparelho antes de enviar. */
  prepare?: (form: FormData) => Promise<void>;
  children?: ReactNode;
};

export function ActionForm({ action, submit, pendingLabel, tone = "main", hidden = {}, disabled = false, prepare, children }: Props) {
  const close = useCloseSheet();
  const [state, formAction, pending] = useActionState(async (previous: Result, form: FormData) => {
    try {
      await prepare?.(form);
    } catch {
      return { error: "Não deu para salvar. Tente de novo." };
    }
    const result = await action(previous, form);
    if (!result?.error && !result?.info) close?.();
    return result ?? {};
  }, {});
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
      {state.info && <p role="status">{state.info}</p>}
      <button className={`button ${tone}`} disabled={pending || disabled}>
        {pending ? (pendingLabel ?? "Salvando…") : submit}
      </button>
    </form>
  );
}
