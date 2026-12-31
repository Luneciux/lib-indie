"use client";

import { useState } from "react";
import { forgetAll } from "@/lib/offline";
import { authClient } from "./auth-client";

export function SignOut() {
  const [failed, setFailed] = useState(false);
  const leave = async () => {
    const left = await authClient.signOut().then(({ error }) => !error, () => false);
    if (!left) return setFailed(true);
    await forgetAll();
    window.location.assign("/entrar");
  };
  return (
    <>
      <button className="link" onClick={leave}>
        Sair da conta
      </button>
      {failed && (
        <p className="error" role="alert">
          Não deu para sair. Confira a internet e tente de novo.
        </p>
      )}
    </>
  );
}
