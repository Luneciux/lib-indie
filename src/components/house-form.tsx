"use client";

import { useState } from "react";
import { setMyHouse } from "@/app/actions";
import { ActionForm } from "./action-form";
import type { House } from "./person-fields";

/** Onde eu moro: uma casa que a família já cadastrou ou uma nova. */
export function HouseForm({ houses, suggestion, next }: { houses: House[]; suggestion: string; next: string }) {
  const [chosen, setChosen] = useState("");
  return (
    <ActionForm action={setMyHouse} submit="Continuar" hidden={{ next }}>
      {houses.length > 0 && (
        <label>
          Onde você mora
          <select name="houseId" value={chosen} onChange={(e) => setChosen(e.target.value)}>
            <option value="">Cadastrar a minha casa</option>
            {houses.map((h) => (
              <option key={h.id} value={h.id}>
                {h.name}
              </option>
            ))}
          </select>
        </label>
      )}
      {!chosen && (
        <>
          <label>
            Nome da casa
            <input name="name" required maxLength={80} defaultValue={suggestion} autoComplete="off" />
          </label>
          <label>
            Endereço <i>opcional</i>
            <input name="address" maxLength={300} autoComplete="street-address" />
          </label>
        </>
      )}
    </ActionForm>
  );
}
