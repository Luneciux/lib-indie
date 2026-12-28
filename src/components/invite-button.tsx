"use client";

import { useState, useTransition } from "react";
import { createInvite } from "@/app/actions";
import type { InviteKind } from "@/lib/library";
import { sendLink } from "./share-link";

export function InviteButton({ kind, familyId, label }: { kind: InviteKind; familyId?: string; label: string }) {
  const [pending, start] = useTransition();
  const [url, setUrl] = useState("");
  const [message, setMessage] = useState("");

  const create = () =>
    start(async () => {
      const result = await createInvite(kind, familyId);
      setMessage(result.error ?? "");
      setUrl(result.url ?? "");
    });

  const share = async () => setMessage(await sendLink({ title: "Minha estante", url }));

  return (
    <div className="invite">
      {url ? (
        <>
          <input readOnly value={url} aria-label="Link do convite" onFocus={(e) => e.target.select()} />
          <button className="button main" onClick={share}>
            Enviar link
          </button>
          <p className="hint">Vale por 7 dias, para uma pessoa.</p>
        </>
      ) : (
        <button type="button" className={kind === "amigo" ? "button quiet" : "button main"} onClick={create} disabled={pending}>
          {pending ? "Criando link…" : label}
        </button>
      )}
      {message && <p role="status">{message}</p>}
    </div>
  );
}
