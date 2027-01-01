"use client";

import { useEffect, useState, type FormEvent } from "react";
import { forgetAll } from "@/lib/offline";
import { authClient } from "./auth-client";

const MESSAGES: Record<string, string> = {
  INVALID_EMAIL_OR_PASSWORD: "E-mail ou senha incorretos.",
  USER_ALREADY_EXISTS: "Já existe uma conta com esse e-mail. Tente entrar.",
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: "Já existe uma conta com esse e-mail. Tente entrar.",
  PASSWORD_TOO_SHORT: "A senha precisa de pelo menos 8 caracteres.",
  INVALID_EMAIL: "Confira o e-mail digitado.",
};

export function SignIn({ google: hasGoogle, next, googleFailed, newcomer = false }: { google: boolean; next: string; googleFailed: boolean; /** Veio por um link de plano: a tela já abre em criar conta. */ newcomer?: boolean }) {
  const [creating, setCreating] = useState(newcomer);
  // O Google só aceita as contas cadastradas como teste. Para quem chega por um link, ele seria um beco sem saída.
  const google = hasGoogle && !(newcomer && creating);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(
    googleFailed ? "Não deu para entrar com o Google. Se você criou a conta com senha, entre com ela." : "",
  );

  // Quem chega aqui saiu da conta, ou a sessão acabou: as telas guardadas dela saem do aparelho.
  useEffect(() => void forgetAll(), []);

  const finish = (failure: { code?: string; status?: number } | null) => {
    if (!failure) return window.location.assign(next);
    setPending(false);
    setError(
      failure.status === 429
        ? "Muitas tentativas. Espere um minuto."
        : (MESSAGES[failure.code ?? ""] ?? "Não deu para entrar agora. Tente de novo."),
    );
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const text = (name: string) => String(form.get(name) ?? "");
    setPending(true);
    setError("");
    const credentials = { email: text("email"), password: text("password") };
    const result = creating
      ? await authClient.signUp.email({ ...credentials, name: text("name").trim() })
      : await authClient.signIn.email(credentials);
    finish(result.error);
  };

  const withGoogle = async () => {
    setPending(true);
    const { error: failure } = await authClient.signIn.social({
      provider: "google",
      callbackURL: next,
      // O convite, ou a tela que a pessoa queria abrir, volta junto.
      errorCallbackURL: `/entrar?erro=google&next=${encodeURIComponent(next)}`,
    });
    if (failure) finish(failure);
  };

  return (
    <div className="signin">
      {google && (
        <>
          <button className="button main" onClick={withGoogle} disabled={pending}>
            Entrar com Google
          </button>
          <p className="or">ou com e-mail</p>
        </>
      )}
      <form className="form" onSubmit={submit}>
        {creating && (
          <label>
            Seu nome
            <input name="name" required maxLength={80} autoComplete="name" />
          </label>
        )}
        <label>
          E-mail
          <input name="email" type="email" required autoComplete="email" />
        </label>
        <label>
          Senha
          <input
            name="password"
            type="password"
            required
            minLength={8}
            autoComplete={creating ? "new-password" : "current-password"}
          />
          {creating && <small>Pelo menos 8 letras ou números. Anote, para não esquecer.</small>}
        </label>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <button className={`button ${google ? "quiet" : "main"}`} disabled={pending}>
          {pending ? "Um instante…" : creating ? "Criar conta" : "Entrar"}
        </button>
      </form>
      <button className="link" onClick={() => setCreating(!creating)}>
        {creating ? "Já tenho conta" : "Criar uma conta nova"}
      </button>
      {!creating && (
        <details>
          <summary>Esqueci a senha</summary>
          <p className="hint">Peça um link de senha nova para quem cuida do app, ou para quem chamou você. O link abre uma tela para escolher outra.</p>
        </details>
      )}
    </div>
  );
}
