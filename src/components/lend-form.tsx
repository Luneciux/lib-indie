"use client";

import { useState } from "react";
import { lendBook } from "@/app/actions";
import { ActionForm } from "./action-form";
import { PersonFields, type House } from "./person-fields";

type Option = { value: string; name: string };
type Props = { bookId: string; groups: { label: string; options: Option[] }[]; houses: House[] };

export function LendForm({ bookId, groups, houses }: Props) {
  const [borrower, setBorrower] = useState(groups.length ? "" : "new");

  return (
    <ActionForm action={lendBook} submit="Emprestar" hidden={{ bookId }}>
      <label>
        Quem pegou
        <select name="borrower" required value={borrower} onChange={(e) => setBorrower(e.target.value)}>
          <option value="" disabled>
            Escolha a pessoa
          </option>
          {groups.map((g, i) => (
            <optgroup key={i} label={g.label}>
              {g.options.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.name}
                </option>
              ))}
            </optgroup>
          ))}
          <option value="new">Outra pessoa, só o nome…</option>
        </select>
      </label>
      {borrower === "new" && <PersonFields houses={houses} />}
      <label>
        Devolver até <i>opcional</i>
        <input name="dueOn" type="date" />
      </label>
    </ActionForm>
  );
}
