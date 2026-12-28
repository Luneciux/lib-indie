/** Chave para reconhecer o mesmo livro mesmo com acento ou pontuação diferente. */
export const titleKey = (title: string) =>
  title
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "");
