"use client";

import { useEffect } from "react";

/** Quem chega pelo endereço de um livro já encontra o painel dele aberto. */
export function OpenFromHash() {
  useEffect(() => {
    const id = location.hash.slice(1);
    if (id) document.getElementById(id)?.querySelector("button")?.click();
  }, []);
  return null;
}
