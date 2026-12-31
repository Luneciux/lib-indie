import Link from "next/link";
import { keepAllChanges, keepChange, undoChange } from "@/app/actions";
import type { getBookChanges } from "@/lib/house-edits";
import { ActionForm } from "./action-form";
import { Cover } from "./cover";

type Props = {
  changes: Awaited<ReturnType<typeof getBookChanges>>;
  /** Na tela inicial, muitas mudanças viram uma linha só. */
  brief?: boolean;
};

/** O que quem mora comigo mudou nos meus livros. Fica na tela até eu desfazer ou manter. */
export function BookChanges({ changes, brief }: Props) {
  if (brief && changes.length > 1)
    return (
      <Link href="/avisos" className="card notice">
        <b>{changes.some((c) => c.passed) ? `${changes.length} avisos sobre os seus livros` : `${changes.length} livros seus foram mudados em casa`}</b>
        <small>Ver o que mudou e responder</small>
      </Link>
    );
  const kept = changes.filter((c) => !c.removed && !c.passed).length;
  const cards = changes.map((c) => (
    <section key={c.bookId} className="card notice change">
      <h2>
        {c.removed
          ? `${c.by} tirou ${c.title} da estante`
          : c.passed === "recebido"
            ? `${c.by} passou ${c.title} para você`
            : c.passed === "devolvido"
              ? `${c.title} voltou para a sua estante`
              : `${c.by} mudou ${c.title}`}
      </h2>
      {!c.removed && c.passed === "recebido" && <p className="hint">O livro estava na estante de quem passou e agora está na sua, com o histórico. Se não for seu, ele volta.</p>}
      {!c.removed && c.passed === "devolvido" && <p className="hint">{c.by} disse que o livro é de outra pessoa.</p>}
      {c.removed && <p className="hint">Se desfizer, ele volta com tudo. Se mantiver, o livro e o histórico dele são apagados.</p>}
      {c.oldCover !== undefined && (
        <div className="versus">
          <div>
            <small>Capa antes</small>
            <Cover title={c.title} author={c.author} url={c.oldCover} />
          </div>
          <div>
            <small>Capa agora</small>
            <Cover title={c.title} author={c.author} url={c.coverUrl} />
          </div>
        </div>
      )}
      {c.lines.length > 0 && (
        <dl>
          {c.lines.map((l) => (
            <div key={l.label}>
              <dt>{l.label}</dt>
              <dd>
                {l.from ? <del>{l.from}</del> : <small>Estava vazio</small>} <ins>{l.to || "Ficou vazio"}</ins>
              </dd>
            </div>
          ))}
        </dl>
      )}
      <div className="answers">
        {(c.passed !== "devolvido" || c.removed) && (
          <ActionForm action={undoChange} submit={!c.removed && c.passed ? "Não é meu" : "Desfazer"} pendingLabel="Um instante…" tone="quiet" hidden={{ bookId: c.bookId }} />
        )}
        <ActionForm action={keepChange} submit={c.removed ? "Apagar" : c.passed === "recebido" ? "É meu" : c.passed ? "Entendi" : "Manter"} pendingLabel="Um instante…" tone={c.removed ? "danger" : "main"} hidden={{ bookId: c.bookId }} />
      </div>
    </section>
  ));
  return (
    <>
      {kept > 1 && (
        <div className="keep-all">
          <ActionForm action={keepAllChanges} submit={`Manter as ${kept} mudanças`} pendingLabel="Um instante…" tone="quiet" />
        </div>
      )}
      {cards}
    </>
  );
}
