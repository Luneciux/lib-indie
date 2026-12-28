export type House = { id: string; name: string };
type Values = { name: string; contact: string; address: string; inFamily: boolean; houseId: string | null };

export function HouseSelect({ houses, value }: { houses: House[]; value?: string | null }) {
  return (
    <label>
      Casa
      <select name="houseId" defaultValue={value ?? ""}>
        <option value="">Sem casa definida</option>
        {houses.map((h) => (
          <option key={h.id} value={h.id}>
            {h.name}
          </option>
        ))}
      </select>
    </label>
  );
}

/** Campos de uma pessoa sem conta no app. Só o nome é obrigatório; a casa só aparece para quem é da família. */
export function PersonFields({ person, houses }: { person?: Partial<Values>; houses: House[] }) {
  return (
    <>
      <label>
        Nome
        <input name="name" required maxLength={120} autoComplete="off" defaultValue={person?.name} />
      </label>
      <label className="check">
        <input name="inFamily" type="checkbox" defaultChecked={person?.inFamily} />É da família
      </label>
      {houses.length > 0 && (
        <div className="house-field">
          <HouseSelect houses={houses} value={person?.houseId} />
        </div>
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
