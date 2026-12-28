import { removeViewer } from "@/app/actions";
import type { getViewers } from "@/lib/family-links";
import { ActionForm } from "./action-form";

type Props = { familyId: string; viewers: Awaited<ReturnType<typeof getViewers>>; owner: boolean };

/** Quem olha a família de fora. O dono pode tirar. */
export function ViewerList({ familyId, viewers, owner }: Props) {
  if (!viewers.length) return null;
  return (
    <ul className="people">
      {viewers.map((v) => (
        <li key={v.id}>
          <span className="who">
            {v.name}
            <small>{v.acceptedAt ? "Só olha" : "Convite sem resposta"}</small>
          </span>
          {owner && <ActionForm action={removeViewer} submit={v.acceptedAt ? "Tirar" : "Cancelar"} pendingLabel="Um instante…" tone="quiet" hidden={{ familyId, userId: v.id }} />}
        </li>
      ))}
    </ul>
  );
}
