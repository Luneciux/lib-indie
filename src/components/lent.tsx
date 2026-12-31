import type { CSSProperties } from "react";
import { dayOf, formatShortDay, loanTime } from "@/lib/dates";
import { Avatar } from "./avatar";

/** O pé da capa de um livro emprestado: quem levou, quanto falta e uma linha com o tempo que já passou. */
export function Lent({ name, label = name, image, account = true, note, spent, late }: { name: string; label?: string; image?: string | null; account?: boolean; note?: string; spent?: number; late?: boolean }) {
  return (
    <span className={late ? "lent late" : "lent"} aria-hidden>
      <span>
        <Avatar name={name} image={image} tone={account ? "account" : "saved"} />
        <b>{label}</b>
      </span>
      {note && <small>{note}</small>}
      {spent !== undefined && <TimeLine spent={spent} />}
    </span>
  );
}

const TimeLine = ({ spent }: { spent: number }) => <span className="time-line" style={{ "--spent": spent } as CSSProperties} />;

/** O prazo do empréstimo, do dia em que saiu ao dia de voltar. */
export function LoanTime({ lentAt, dueOn }: { lentAt: Date; dueOn: string }) {
  const { note, late, spent } = loanTime(lentAt, dueOn);
  return (
    <span className={late ? "loan-time late" : "loan-time"}>
      <TimeLine spent={spent} />
      <small>saiu {formatShortDay(dayOf(lentAt))}</small>
      <small>
        <b>{note}</b>
        {!note.startsWith("até") && `, ${late ? "venceu " : ""}${formatShortDay(dueOn)}`}
      </small>
    </span>
  );
}
