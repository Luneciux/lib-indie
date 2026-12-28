"use client";

import { useState } from "react";
import { lendBook } from "@/app/actions";
import { titleKey } from "@/lib/title";
import { ActionForm } from "./action-form";
import { Avatar } from "./avatar";
import { PeopleSearch, relationLabel } from "./people-search";
import { PersonFields, type FamilyChoice } from "./person-fields";

type Option = { value: string; name: string; image?: string | null };
type Tone = "account" | "saved" | "outside";
type Picked = Option & { note: string; tone: Tone };
type Props = {
  bookId: string;
  /** De quem é o livro: não aparecem na busca de quem pegou. */
  owners: string[];
  groups: { label: string; options: Option[] }[];
  families: FamilyChoice[];
  /** Em quantos dias os livros deste dono voltam, sem data marcada. */
  returnDays: number;
};

/** Primeiro quem pegou: alguém que já conheço, qualquer pessoa com conta ou só um nome. Depois, o prazo. */
export function LendForm({ bookId, owners, groups, families, returnDays }: Props) {
  const [picked, setPicked] = useState<Picked | null>(null);

  const button = (p: Picked) => (
    <li key={p.value}>
      <button type="button" className="pick" onClick={() => setPicked(p)}>
        <Avatar name={p.name} image={p.image} tone={p.tone} />
        <span>
          <b>{p.name}</b>
          <small>{p.note}</small>
        </span>
      </button>
    </li>
  );

  if (!picked)
    return (
      <PeopleSearch label="Quem pegou o livro" placeholder="Quem pegou? Nome ou e-mail">
        {(query, found) => {
          const known = groups.flatMap((g) =>
            g.options
              .filter((o) => titleKey(o.name).includes(titleKey(query)))
              .map((o): Picked => ({ ...o, note: g.label, tone: o.value.startsWith("user:") ? "account" : "saved" })),
          ).filter((o, i, all) => all.findIndex((x) => x.value === o.value) === i);
          const others = found.filter((f) => !owners.includes(f.id) && !known.some((k) => k.value === `user:${f.id}`));
          return (
            <ul className="picks">
              {known.map(button)}
              {others.map((f) =>
                button({ value: `user:${f.id}`, name: f.name, image: f.image, note: relationLabel(f), tone: "account" }),
              )}
              {query && button({ value: "new", name: query, note: "Não tem conta: anotar só o nome", tone: "outside" })}
              {!query && known.length === 0 && (
                <li className="hint">Digite o nome de quem pegou. Se a pessoa não tiver conta, fica só o nome.</li>
              )}
            </ul>
          );
        }}
      </PeopleSearch>
    );

  return (
    <ActionForm action={lendBook} submit={`Emprestar para ${picked.name}`} hidden={{ bookId, borrower: picked.value }}>
      <button type="button" className="pick chosen" onClick={() => setPicked(null)}>
        <Avatar name={picked.name} image={picked.image} tone={picked.tone} />
        <span>
          <b>{picked.name}</b>
          <small>{picked.note}</small>
        </span>
        <u>Trocar</u>
      </button>
      {picked.value === "new" && (
        <PersonFields families={families}>
          <input type="hidden" name="name" value={picked.name} />
        </PersonFields>
      )}
      <label>
        Devolver até <i>opcional</i>
        <input name="dueOn" type="date" />
        <small className="hint">Sem data, o prazo é de {returnDays} dias.</small>
      </label>
    </ActionForm>
  );
}
