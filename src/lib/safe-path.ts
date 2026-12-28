/** Só aceita caminhos do próprio app, para o login não redirecionar para outro site. */
export const safePath = (path: string | undefined) =>
  path && /^\/(?![/\\])[^\\\s]*$/.test(path) ? path : "/";
