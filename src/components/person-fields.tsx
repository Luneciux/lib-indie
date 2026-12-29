"use client";

import { useState } from "react";

export type House = { id: string; name: string };
/** Família com as casas dela. Quem não tem família usa só as próprias casas, com id vazio. Quem usa só o catálogo não tem nenhuma. */
export type FamilyChoice = { id: string; name: string; houses: House[] };
type Values = { name: string; contact: string; address: string; inFamily: boolean; houseId: string | null };

type Props = {
  person?: Partial<Values>;
  families: FamilyChoice[];
  /** Nome já digitado em outro campo. */
  children?: React.ReactNode;
};

/** Campos de uma pessoa sem conta no app. Só o nome é obrigatório; família e casa só aparecem para quem é da família. */
export function PersonFields({ person, families, children }: Props) {
  const [inFamily, setInFamily] = useState(Boolean(person?.inFamily));
  const [familyId, setFamilyId] = useState(families[0]?.id ?? "");
  const houses = families.find((f) => f.id === familyId)?.houses ?? [];
  return (
    <>
      {children ?? (
        <label>
          Nome
          <input name="name" required maxLength={120} autoComplete="off" defaultValue={person?.name} />
        </label>
      )}
      {families.length > 0 && (
        <label className="check">
          <input name="inFamily" type="checkbox" checked={inFamily} onChange={(e) => setInFamily(e.target.checked)} />É da família
        </label>
      )}
      {inFamily && families.length > 1 && (
        <label>
          Família
          <select value={familyId} onChange={(e) => setFamilyId(e.target.value)}>
            {families.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name}
              </option>
            ))}
          </select>
        </label>
      )}
      {inFamily && <input type="hidden" name="familyId" value={familyId} />}
      {inFamily && houses.length > 0 && (
        <label key={familyId}>
          Casa
          <select name="houseId" defaultValue={person?.houseId ?? ""}>
            <option value="">Sem casa definida</option>
            {houses.map((h) => (
              <option key={h.id} value={h.id}>
                {h.name}
              </option>
            ))}
          </select>
        </label>
      )}
      <details open={Boolean(person?.contact || person?.address)}>
        <summary>Contato e endereço</summary>
        <label>
          Telefone ou contato
          <input name="contact" maxLength={120} autoComplete="off" defaultValue={person?.contact} />
        </label>
        <label>
          Endereço
          <input name="address" maxLength={300} autoComplete="off" defaultValue={person?.address} />
        </label>
      </details>
    </>
  );
}
