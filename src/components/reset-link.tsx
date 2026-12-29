"use client";

import { useState, useTransition } from "react";
import { createResetLink } from "@/app/actions";
import { SendText } from "./share-link";

/** Cria o link para quem esqueceu a senha. */
export function ResetLink({ userId, name }: { userId: string; name: string }) {
  const [url, setUrl] = useState("");
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  if (url)
    return (
      <>
        <p>Mande só para {name}. Quem abrir o link escolhe a senha da conta.</p>
        <SendText title="Senha nova" text={`Oi! Escolha a sua senha nova do app aqui. O link vale por um dia: ${url}`} label="Mandar o link" />
      </>
    );
  return (
    <>
      <p>O link deixa {name} escolher uma senha nova. Vale por um dia e só uma vez. A senha de agora continua até a troca.</p>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <button
        type="button"
        className="button main"
        disabled={pending}
        onClick={() =>
          start(async () => {
            const result = await createResetLink(userId).catch(() => ({ error: "Não deu certo. Tente de novo.", url: "" }));
            setError(result.error ?? "");
            setUrl(result.url ?? "");
          })
        }
      >
        {pending ? "Criando…" : "Criar o link"}
      </button>
    </>
  );
}
