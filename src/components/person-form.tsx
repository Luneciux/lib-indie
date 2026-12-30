"use client";

import type { ComponentProps } from "react";
import { addPerson, updatePerson } from "@/app/actions";
import { ActionForm } from "./action-form";
import { PersonFields } from "./person-fields";
import { Characters, PhotoField, usePhoto } from "./photo-field";

type Props = Pick<ComponentProps<typeof PersonFields>, "families"> & {
  /** Com id, edita quem já está cadastrado. */
  person: NonNullable<ComponentProps<typeof PersonFields>["person"]> & { id?: string; image?: string | null };
};

/** Cadastro de uma pessoa sem conta, com foto ou personagem se quiser. */
export function PersonForm({ person, families }: Props) {
  const photo = usePhoto({ image: person.image ?? null });
  return (
    <ActionForm
      action={person.id ? updatePerson : addPerson}
      submit={person.id ? "Salvar" : "Adicionar"}
      hidden={person.id ? { personId: person.id } : undefined}
      prepare={photo.fill}
    >
      <PhotoField name={person.name || "?"} photo={photo} tone={person.inFamily ? "saved" : "outside"} />
      <details>
        <summary>Ou um personagem</summary>
        <Characters photo={photo} legend="No lugar da foto" />
      </details>
      <PersonFields person={person} families={families} />
    </ActionForm>
  );
}
