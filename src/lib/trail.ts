/** Uma tela por onde a pessoa passou. key é a posição dela no histórico do navegador, quando ele diz. */
export type Stop = { path: string; url: string; key?: string };

const MOST = 30;
/** Telas de passagem: a seta nunca volta para elas. */
const PASSING = /^\/(entrar|casa|convite|ler)(\/|$)|\/(avaliar|resenha|fim)$|^\/listas\/[^/]+\/(editar|adicionar)$|^\/familia\/juntar$/;

/** Anota onde a pessoa está. Voltar a uma tela por onde ela já passou desfaz o que veio depois. */
export function walk(trail: Stop[], here: Stop): Stop[] {
  const before = trail.findLastIndex((s) => s.path === here.path);
  return [...(before < 0 ? trail : trail.slice(0, before)), here].slice(-MOST);
}

/** A tela para onde a seta volta, se a pessoa veio de alguma. */
export const previous = (trail: Stop[]): Stop | undefined => trail.slice(0, -1).findLast((s) => !PASSING.test(s.path));
