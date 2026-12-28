"use client";

import { useState } from "react";
import { joinHouses } from "@/app/actions";
import { ActionForm } from "./action-form";

type Side = {
  id: string;
  name: string;
  mine: boolean;
  /** Outras pessoas com conta que moram nela. */
  accounts: string[];
  /** Quem está nela sem conta. */
  saved: string[];
};

const list = (names: string[]) => new Intl.ListFormat("pt-BR").format(names);

/** Duas casas que são a mesma viram uma. Mostra o resultado antes de confirmar. */
export function HouseJoiner({ house, others }: { house: Side; others: Side[] }) {
  const [otherId, setOtherId] = useState(others[0]!.id);
  const [name, setName] = useState(house.name);
  const other = others.find((o) => o.id === otherId) ?? others[0]!;
  const lives = [house, other].find((s) => s.mine);
  // Com outras contas nas duas, quem mora na outra casa precisa aceitar.
  const ask = house.accounts.length > 0 && other.accounts.length > 0;
  const guests = lives === house ? other : house;
  const people = [...(lives ? ["você"] : []), ...house.accounts, ...other.accounts, ...house.saved, ...other.saved];

  return (
    <ActionForm
      action={joinHouses}
      submit={ask ? "Enviar pedido" : "Juntar as duas"}
      pendingLabel="Juntando…"
      hidden={{ houseId: house.id, otherId: other.id, ...(ask && { name: house.name }) }}
    >
      <label>
        {house.name} é a mesma casa que
        <select
          value={other.id}
          onChange={(e) => {
            setOtherId(e.target.value);
            setName(house.name);
          }}
        >
          {others.map((o) => (
            <option key={o.id} value={o.id}>
              {o.name}
            </option>
          ))}
        </select>
      </label>
      {!ask && (
        <label>
          Nome da casa
          <input name="name" required maxLength={80} value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" />
        </label>
      )}
      {!ask && other.name !== house.name && (
        <div className="chips wrap" role="group" aria-label="Sugestões de nome">
          {[house.name, other.name].map((n) => (
            <button key={n} type="button" aria-pressed={name === n} onClick={() => setName(n)}>
              {n}
            </button>
          ))}
        </div>
      )}
      {!ask ? (
        <p className="hint">
          {people.length ? `Fica uma casa só, com ${list(people)}.` : "Fica uma casa só."} Os livros continuam sendo de cada um. Não
          dá para desfazer.
        </p>
      ) : lives ? (
        <p className="hint">
          {list(guests.accounts)} {guests.accounts.length === 1 ? "precisa" : "precisam"} aceitar. A casa que fica é {lives.name}, a sua.
        </p>
      ) : (
        <p className="hint">Há contas morando nas duas. Quem pode juntar é alguém que mora em uma delas.</p>
      )}
    </ActionForm>
  );
}
