"use client";

import { useOptimistic, useState, useTransition } from "react";
import { createList, setInList } from "@/app/actions";
import { ActionForm } from "./action-form";

type Item = { id: string; name: string; has: boolean };

/** As listas de um livro: tocar põe ou tira. */
export function ListToggles({ bookId, lists }: { bookId: string; lists: Item[] }) {
  const [shown, toggle] = useOptimistic(lists, (all, id: string) =>
    all.map((l) => (l.id === id ? { ...l, has: !l.has } : l)),
  );
  const [, start] = useTransition();
  const [error, setError] = useState("");

  const change = (list: Item) =>
    start(async () => {
      toggle(list.id);
      setError((await setInList(list.id, [bookId], !list.has)).error ?? "");
    });

  return (
    <>
      {shown.length > 0 && (
        <div className="chips wrap">
          {shown.map((l) => (
            <button type="button" key={l.id} aria-pressed={l.has} onClick={() => change(l)}>
              {l.name}
            </button>
          ))}
        </div>
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <details key={lists.length}>
        <summary>Nova lista</summary>
        <ActionForm action={createList} submit="Criar com este livro" hidden={{ bookId }}>
          <label>
            Nome da lista
            <input name="name" required maxLength={80} placeholder="Para ler nas férias" autoComplete="off" />
          </label>
        </ActionForm>
      </details>
    </>
  );
}
