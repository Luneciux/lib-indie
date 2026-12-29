"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { authClient } from "./auth-client";

export function NewPassword({ token }: { token: string }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const send = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const newPassword = String(new FormData(e.currentTarget).get("password") ?? "");
    setPending(true);
    setError("");
    const { error: failure } = await authClient.resetPassword({ newPassword, token }).catch(() => ({ error: { code: "" } }));
    setPending(false);
    if (!failure) setDone(true);
    else setError(failure.code === "INVALID_TOKEN" ? "Este link já foi usado ou venceu. Peça um novo para quem cuida do app." : "Não deu para salvar agora. Tente de novo.");
  };
  if (done)
    return (
      <div className="signin">
        <p role="status">Pronto, a senha foi trocada.</p>
        <Link href="/entrar" className="button main">
          Entrar
        </Link>
      </div>
    );
  return (
    <div className="signin">
      <form className="form" onSubmit={send}>
        <label>
          Senha nova
          <input name="password" type="password" required minLength={8} maxLength={128} autoComplete="new-password" />
          <small>Pelo menos 8 caracteres</small>
        </label>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <button className="button main" disabled={pending}>
          {pending ? "Salvando…" : "Salvar a senha"}
        </button>
      </form>
    </div>
  );
}
