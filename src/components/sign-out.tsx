"use client";

import { authClient } from "./auth-client";

export function SignOut() {
  return (
    <button
      className="link"
      onClick={async () => {
        await authClient.signOut();
        window.location.assign("/entrar");
      }}
    >
      Sair da conta
    </button>
  );
}
