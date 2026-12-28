import { redirect } from "next/navigation";
import type { CSSProperties } from "react";
import { FamilyTabs } from "@/components/family-tabs";
import { PersonNode, type Node } from "@/components/person-node";
import { Screen } from "@/components/screen";
import { Sheet, type SheetItem } from "@/components/sheet";
import { Zoomable } from "@/components/zoomable";
import { getDb } from "@/db";
import { COLUMN, layoutFamilies } from "@/lib/family-graph";
import { getHousehold, getPeople, getShelf } from "@/lib/library";
import { requireUser } from "@/lib/session";

const TONES = ["var(--lilac)", "var(--coral)", "var(--pink)", "var(--yellow)"];
const tone = (index: number) => TONES[index % TONES.length];
/** Altura do espaço das linhas entre as famílias e as casas. */
const WIRES = 112;

/** Todas as famílias da pessoa em um desenho só, ligadas pelas casas em comum. */
export default async function Todas() {
  const user = await requireUser("/familia/todas");
  const db = getDb();
  const [{ families, houses, members }, everyone, shelf] = await Promise.all([
    getHousehold(db, user.id),
    getPeople(db, user.id),
    getShelf(db, user.id),
  ]);
  if (families.length < 2) redirect("/familia");

  const lent = shelf.filter((b) => b.loan);
  const people = everyone.filter((p) => p.inFamily);
  const names = (all: { name: string }[]) => all.map((f) => f.name).join(" e ");
  const familiesOf = (houseId: string) => families.filter((f) => f.houses.some((h) => h.id === houseId));
  const open = (all: typeof families): SheetItem[] =>
    all.map((f) => ({ label: `Abrir a família ${f.name}`, hint: "Para editar", href: `/familia?f=${f.id}` }));

  const nodes = [
    ...members.map((m) => {
      const own = families.filter((f) => f.members.some((x) => x.id === m.id));
      const isMe = m.id === user.id;
      return {
        own,
        houseId: m.houseId,
        key: `user:${m.id}`,
        name: isMe ? "Você" : m.name,
        initial: m.name,
        image: m.image,
        kind: "account" as const,
        books: lent.filter((b) => b.loan!.borrowerId === m.id),
      };
    }),
    ...people.map((p) => ({
      own: families.filter((f) => f.id === p.familyId),
      houseId: p.houseId,
      key: `person:${p.id}`,
      name: p.name,
      kind: "saved" as const,
      books: lent.filter((b) => b.loan!.personId === p.id),
    })),
  ].map(({ own, houseId, ...n }) => {
    const around = houseId ? familiesOf(houseId) : [];
    const node: Node = {
      ...n,
      // Na casa que liga famílias, pode morar alguém que está só em uma delas.
      tag: own.length && own.length < around.length ? `só ${names(own)}` : undefined,
      note: own.length ? `${own.length > 1 ? "Famílias" : "Família"} ${names(own)}` : "Sem família",
      items: open(own),
    };
    return { node, own, houseId: around.length ? houseId : null };
  });
  const looseIn = (familyId: string) => nodes.filter((n) => !n.houseId && n.own[0]?.id === familyId);
  const layout = layoutFamilies(
    families,
    families.filter((f) => looseIn(f.id).length).map((f) => f.id),
  );
  const myHouseId = members.find((m) => m.id === user.id)?.houseId;

  return (
    <Screen block title="Todas as famílias" tagline="As casas em comum ligam uma família à outra">
      <FamilyTabs families={families} current="todas" />
      <Zoomable width={layout.width}>
        <div className="tree graph">
          <div className="graph-families">
            {layout.families.map(({ id, x }, i) => {
              const f = families[i];
              return (
                <div key={id} style={{ left: x, "--tone": tone(i) } as CSSProperties}>
                  <Sheet title={`Família ${f.name}`} triggerClass="node root" trigger={<b>{f.name}</b>} items={open([f])}>
                    <p className="hint">
                      {f.houses.length} {f.houses.length === 1 ? "casa" : "casas"}, {f.members.length}{" "}
                      {f.members.length === 1 ? "pessoa com conta" : "pessoas com conta"}
                    </p>
                  </Sheet>
                </div>
              );
            })}
          </div>
          <svg className="wires" width={layout.width} height={WIRES} viewBox={`0 0 ${layout.width} ${WIRES}`} aria-hidden>
            {layout.houses.flatMap((h) =>
              h.families.map((i, n) => {
                const from = layout.families[i].x;
                // As linhas de uma casa em comum chegam lado a lado.
                const to = h.x + (n - (h.families.length - 1) / 2) * 14;
                return (
                  <path
                    key={`${h.id}:${i}`}
                    d={`M${from} 0C${from} ${WIRES * 0.6} ${to} ${WIRES * 0.4} ${to} ${WIRES}`}
                    style={{ stroke: tone(i) }}
                  />
                );
              }),
            )}
          </svg>
          <ul className="graph-houses" style={{ gridTemplateColumns: `repeat(${layout.houses.length}, ${COLUMN}px)` }}>
            {layout.houses.map((column) => {
              const house = column.loose ? null : houses.find((h) => h.id === column.id)!;
              const around = column.families.map((i) => families[i]);
              const leaves = house ? nodes.filter((n) => n.houseId === house.id) : looseIn(column.id);
              return (
                <li key={`${column.loose}:${column.id}`} className={house && house.id === myHouseId ? "mine" : undefined}>
                  {house ? (
                    <Sheet
                      title={house.name}
                      triggerClass="node house"
                      trigger={
                        <>
                          <i className="avatar" aria-hidden>
                            <svg viewBox="0 0 24 24">
                              <path d="M4 11l8-7 8 7M6 9.5V20h12V9.5" />
                            </svg>
                          </i>
                          <b>{house.name}</b>
                        </>
                      }
                      items={open(around)}
                    >
                      <p className="hint">
                        {house.address || "Sem endereço"}
                        <br />
                        {around.length > 1 ? "Liga as famílias" : "Família"} {names(around)}
                      </p>
                    </Sheet>
                  ) : (
                    <span className="node house none">
                      <i className="avatar" aria-hidden>
                        ?
                      </i>
                      <b>Sem casa</b>
                    </span>
                  )}
                  <ul className="leaves">
                    {leaves.map(({ node }) => (
                      <li key={node.key}>
                        <PersonNode node={node} />
                      </li>
                    ))}
                  </ul>
                </li>
              );
            })}
          </ul>
        </div>
      </Zoomable>
    </Screen>
  );
}
