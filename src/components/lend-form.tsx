"use client";

import { useState } from "react";
import { lendBook } from "@/app/actions";
import { ActionForm } from "./action-form";

export function LendForm({ bookId, contacts }: { bookId: string; contacts: { id: string; name: string }[] }) {
  const [borrowerId, setBorrowerId] = useState(contacts[0]?.id ?? "");
  return (
    <ActionForm action={lendBook} submit="Emprestar" hidden={{ bookId, borrowerId }}>
      {contacts.length > 0 && (
        <div className="chips wrap" role="group" aria-label="Para quem">
          {contacts.map((c) => (
            <button type="button" key={c.id} aria-pressed={borrowerId === c.id} onClick={() => setBorrowerId(c.id)}>
              {c.name}
            </button>
          ))}
          <button type="button" aria-pressed={!borrowerId} onClick={() => setBorrowerId("")}>
            Outra pessoa
          </button>
        </div>
      )}
      {!borrowerId && (
        <label>
          Nome de quem vai levar
          <input name="borrowerName" required maxLength={120} autoComplete="off" />
        </label>
      )}
      <label>
        Telefone ou contato <i>opcional</i>
        <input name="contact" maxLength={120} autoComplete="off" />
      </label>
      <label>
        Endereço <i>opcional</i>
        <input name="address" maxLength={300} autoComplete="off" />
      </label>
      <label>
        Devolver até <i>opcional</i>
        <input name="dueOn" type="date" />
      </label>
    </ActionForm>
  );
}
