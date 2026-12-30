"use client";

import { useState, useTransition } from "react";
import { saveProfile } from "@/app/actions";
import { Characters, PhotoField, usePhoto } from "./photo-field";
import { useCloseSheet } from "./sheet";

type Props = { name: string; about: string; image: string | null; ownPhoto: boolean; accountPhoto: string | null };

/** Nome, foto e frase. Nada muda até tocar em Salvar. */
export function ProfileEditor({ name, about, ...current }: Props) {
  const close = useCloseSheet();
  const photo = usePhoto(current);
  const [error, setError] = useState("");
  const [saving, start] = useTransition();
  const save = (form: FormData) =>
    start(async () => {
      setError("");
      try {
        await photo.fill(form);
        const result = await saveProfile(form);
        if (result.error) setError(result.error);
        else {
          photo.choose({});
          close?.();
        }
      } catch {
        setError("Não deu para salvar. Tente de novo.");
      }
    });

  return (
    <form
      className="form"
      onSubmit={(e) => {
        // Com action, o React limparia os campos quando desse erro.
        e.preventDefault();
        save(new FormData(e.currentTarget));
      }}
    >
      <PhotoField name={name} photo={photo} />
      <label>
        Nome
        <input name="name" defaultValue={name} required maxLength={80} autoComplete="name" />
      </label>
      <label>
        Sobre mim
        <textarea name="about" defaultValue={about} rows={3} maxLength={200} placeholder="O que gosta de ler, o livro da vida…" />
      </label>
      <Characters photo={photo} legend="Ou um personagem no lugar da foto" />
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <button type="submit" className="button main sheet-save" disabled={saving}>
        {saving ? "Salvando…" : "Salvar"}
      </button>
    </form>
  );
}
