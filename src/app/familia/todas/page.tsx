import { redirect } from "next/navigation";
import { FamilyGraph, HouseIcon, tone } from "@/components/family-graph";
import { FamilyTabs } from "@/components/family-tabs";
import { PersonNode, type Node } from "@/components/person-node";
import { Screen } from "@/components/screen";
import { Sheet, type SheetItem } from "@/components/sheet";
import { getDb } from "@/db";
import { getHousehold, getPeople, getShelf } from "@/lib/library";
import { requireUser } from "@/lib/session";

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
      image: p.image,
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
  const myHouseId = members.find((m) => m.id === user.id)?.houseId;

  return (
    <Screen block title="Todas as famílias" tagline="As casas em comum ligam uma família à outra">
      <FamilyTabs families={families} current="todas" />
      <FamilyGraph
        families={families.map((f) => ({
          id: f.id,
          houses: f.houses,
          node: (
            <Sheet title={`Família ${f.name}`} triggerClass="node root" trigger={<b>{f.name}</b>} items={open([f])}>
              <p className="hint">
                {f.houses.length} {f.houses.length === 1 ? "casa" : "casas"}, {f.members.length}{" "}
                {f.members.length === 1 ? "pessoa com conta" : "pessoas com conta"}
              </p>
            </Sheet>
          ),
        }))}
        loose={families.filter((f) => looseIn(f.id).length).map((f) => f.id)}
        branch={(id, isLoose) => {
          const leaves = isLoose ? looseIn(id) : nodes.filter((n) => n.houseId === id);
          const people = leaves.map((l) => l.node);
          const tones = leaves.map((l) => (l.own.length ? l.own.map((f) => tone(families.indexOf(f))) : ["var(--field)"]));
          if (isLoose)
            return {
              people,
              tones,
              node: (
                <span className="node house none">
                  <i className="avatar" aria-hidden>
                    ?
                  </i>
                  <b>Sem casa</b>
                </span>
              ),
            };
          const house = houses.find((h) => h.id === id)!;
          const around = familiesOf(id);
          return {
            people,
            tones,
            node: (
              <div className={id === myHouseId ? "mine" : undefined}>
                <Sheet
                  title={house.name}
                  triggerClass="node house"
                  trigger={
                    <>
                      <HouseIcon />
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
              </div>
            ),
          };
        }}
      />
    </Screen>
  );
}
