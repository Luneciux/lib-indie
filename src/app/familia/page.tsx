import Link from "next/link";
import { redirect } from "next/navigation";
import {
  addHouse,
  addPerson,
  cancelFamilyInvite,
  cancelFriendRequest,
  cancelHouseInvite,
  cancelHouseRequest,
  createFamily,
  deletePerson,
  leaveFamily,
  passHouse,
  removeFriend,
  removeHouse,
  removeResident,
  renameFamily,
  setMyHouse,
  updateHouse,
  updatePerson,
} from "@/app/actions";
import { ActionForm } from "@/components/action-form";
import { FamilyTabs } from "@/components/family-tabs";
import { HouseJoiner } from "@/components/house-joiner";
import { Notices } from "@/components/notices";
import { PeopleInviter } from "@/components/people-inviter";
import { PersonFields } from "@/components/person-fields";
import { PersonNode, type Node } from "@/components/person-node";
import { Screen } from "@/components/screen";
import { Sheet, type SheetItem } from "@/components/sheet";
import { getDb } from "@/db";
import { getMyHouseRequest, getResidents } from "@/lib/house-owner";
import {
  familyChoices,
  getFriends,
  getHousehold,
  getMyHouse,
  getNotices,
  getPeople,
  getSentFriendRequests,
  getSentHouseInvites,
  getSentInvites,
  getShelf,
} from "@/lib/library";
import { requireUser } from "@/lib/session";

type Props = { searchParams: Promise<{ f?: string | string[] }> };

function HouseFields({ name, address }: { name?: string; address?: string }) {
  return (
    <>
      <label>
        Nome da casa
        <input name="name" required maxLength={80} placeholder="Casa da vó" autoComplete="off" defaultValue={name} />
      </label>
      <label>
        Endereço <i>opcional</i>
        <input name="address" maxLength={300} autoComplete="off" defaultValue={address} />
      </label>
    </>
  );
}

const Plus = ({ label }: { label: string }) => (
  <>
    <i className="avatar add" aria-hidden>
      <svg viewBox="0 0 24 24">
        <path d="M12 5v14M5 12h14" />
      </svg>
    </i>
    <span>{label}</span>
  </>
);

export default async function Familia({ searchParams }: Props) {
  const user = await requireUser("/familia");
  const db = getDb();
  if (!(await getMyHouse(db, user.id))) redirect("/casa?next=/familia");
  const [{ f }, { families, houses: allHouses, members: household }, friends, everyone, shelf, notices, asked, toHouse, wanted, roommates] = await Promise.all([
    searchParams,
    getHousehold(db, user.id),
    getFriends(db, user.id),
    getPeople(db, user.id),
    getShelf(db, user.id),
    getNotices(db, user.id),
    getSentFriendRequests(db, user.id),
    getSentHouseInvites(db, user.id),
    getMyHouseRequest(db, user.id),
    getResidents(db, user.id),
  ]);
  const family = families.find((x) => x.id === f) ?? families[0] ?? null;
  const relatives = family?.members ?? [];
  // Quem mora comigo aparece mesmo sem ser desta família.
  const members = [...relatives, ...roommates.filter((r) => !relatives.some((m) => m.id === r.id))];
  const houses = family?.houses ?? allHouses;
  const myHouseId = members.find((m) => m.id === user.id)?.houseId ?? null;
  const ownsMine = members.some((m) => m.id === user.id && m.ownsHouse);
  const taken = (houseId: string) => household.some((m) => m.houseId === houseId && m.id !== user.id);
  // As pessoas desta família e as que cadastrei antes de elas terem uma.
  const people = everyone.filter((p) => p.inFamily && (p.familyId === (family?.id ?? null) || !p.familyId));
  const strangers = everyone.filter((p) => !p.inFamily);
  const choices = familyChoices(family ? [family] : [], houses);
  const sent = family ? await getSentInvites(db, family.id) : [];
  const history = (who: string): SheetItem => ({
    label: "Histórico",
    href: `/emprestados/historico?quem=${encodeURIComponent(who)}`,
  });
  const lent = shelf.filter((b) => b.loan);

  /** O que o responsável pela casa pode fazer com quem mora nela. */
  const manage = (m: (typeof members)[number]): SheetItem[] => [
    {
      label: "Passar a casa para esta pessoa",
      hint: "Ela passa a decidir quem mora nela e quais livros a família vê",
      panel: (
        <>
          <p>Você continua morando na casa, mas deixa de ser responsável por ela.</p>
          <ActionForm action={passHouse} submit={`Passar para ${m.name}`} hidden={{ userId: m.id }} />
        </>
      ),
    },
    {
      label: "Tirar da casa",
      danger: true,
      panel: (
        <ActionForm action={removeResident} submit={`Tirar ${m.name}`} tone="danger" hidden={{ userId: m.id }}>
          <p>A conta e os livros continuam com {m.name}, que vai cadastrar outra casa quando abrir o app.</p>
          {families.some((x) => x.members.some((y) => y.id === m.id)) && (
            <label className="check">
              <input type="checkbox" name="fromFamilies" />
              <span>
                Tirar também da família
                <small>Vocês deixam de ver os livros um do outro. Vale para todas as famílias que vocês têm em comum.</small>
              </span>
            </label>
          )}
        </ActionForm>
      ),
    },
  ];
  const account = (m: (typeof members)[number]): Node => {
    const isMe = m.id === user.id;
    return {
      key: `user:${m.id}`,
      name: isMe ? "Você" : m.name,
      initial: m.name,
      image: m.image,
      kind: "account",
      tag: m.ownsHouse ? "responsável" : undefined,
      note: [
        isMe ? `${m.name}, é a sua conta` : "Tem conta no app",
        m.ownsHouse && "responsável pela casa",
        family && !relatives.some((r) => r.id === m.id) && "não está nesta família",
      ]
        .filter(Boolean)
        .join(", "),
      books: lent.filter((b) => b.loan!.borrowerId === m.id),
      items: isMe
        ? [
            {
              label: "Mudar de casa",
              hint: "A casa nova vale em todas as suas famílias",
              panel: (
                <>
                  {houses.length > 1 && (
                    <ActionForm action={setMyHouse} submit="Morar nesta casa" hidden={{ next: "/familia" }}>
                      <p className="hint">Se já mora alguém com conta nela, o responsável precisa aceitar.</p>
                      <label>
                        Casa
                        <select name="houseId" defaultValue={m.houseId ?? ""}>
                          {houses.map((h) => (
                            <option key={h.id} value={h.id}>
                              {h.name}
                            </option>
                          ))}
                        </select>
                      </label>
                    </ActionForm>
                  )}
                  {ownsMine && roommates.length > 1 && (
                    <p className="hint">Se você se mudar, outra pessoa que mora na casa passa a responder por ela.</p>
                  )}
                  <ActionForm action={setMyHouse} submit="Criar e mudar" tone="quiet" hidden={{ next: "/familia" }}>
                    <HouseFields />
                  </ActionForm>
                </>
              ),
            },
          ]
        : [history(`user:${m.id}`), ...(ownsMine && m.houseId === myHouseId ? manage(m) : [])],
    };
  };
  const saved = (p: (typeof people)[number]): Node => ({
    key: `person:${p.id}`,
    name: p.name,
    kind: p.inFamily ? "saved" : "outside",
    note: [p.contact, p.address].filter(Boolean).join(", ") || (p.inFamily ? "Sem conta no app" : "De fora da família"),
    books: lent.filter((b) => b.loan!.personId === p.id),
    items: [
      {
        label: "Editar",
        panel: (
          <ActionForm action={updatePerson} submit="Salvar" hidden={{ personId: p.id }}>
            <PersonFields person={p} families={choices} />
          </ActionForm>
        ),
      },
      history(`person:${p.id}`),
      {
        label: "Apagar pessoa",
        danger: true,
        panel: (
          <>
            <p>O nome continua no histórico, sem contato nem endereço.</p>
            <ActionForm action={deletePerson} submit={`Apagar ${p.name}`} tone="danger" hidden={{ personId: p.id }} />
          </>
        ),
      },
    ],
  });
  const friend = (f: (typeof friends)[number]): Node => ({
    key: `user:${f.id}`,
    name: f.name,
    image: f.image,
    kind: "outside",
    note: "Amigo com conta: vê sua estante, mas não com quem está cada livro",
    books: lent.filter((b) => b.loan!.borrowerId === f.id),
    items: [
      { label: "Ver a estante", href: `/amigos/${f.id}` },
      history(`user:${f.id}`),
      {
        label: "Remover dos amigos",
        danger: true,
        panel: <ActionForm action={removeFriend} submit={`Remover ${f.name}`} tone="danger" hidden={{ friendId: f.id }} />,
      },
    ],
  });
  // Quem está com um livro mas não é da família, amigo nem foi cadastrado, ou é de outra família minha.
  const shown = new Set([...members, ...friends].map((p) => `user:${p.id}`));
  for (const p of [...people, ...strangers]) shown.add(`person:${p.id}`);
  const others = new Map<string, Node>();
  for (const b of lent) {
    const { borrowerId, personId, borrowerName } = b.loan!;
    const id = borrowerId ? `user:${borrowerId}` : personId ? `person:${personId}` : `nome:${borrowerName.toLowerCase()}`;
    if (shown.has(id)) continue;
    const node = others.get(id) ?? {
      key: id,
      name: borrowerName,
      kind: "outside",
      note: b.loan!.outside ? "De fora da família" : "É de outra família sua",
      items: id.startsWith("nome:") ? [] : [history(id)],
      books: [],
    };
    node.books.push(b);
    others.set(id, node);
  }

  const residents = (houseId: string | null) => [
    ...members.filter((m) => m.houseId === houseId).map(account),
    ...people.filter((p) => p.inFamily && p.houseId === houseId).map(saved),
  ];
  const outside = [
    ...friends.filter((f) => !members.some((m) => m.id === f.id)).map(friend),
    ...strangers.map(saved),
    ...others.values(),
  ];
  const personForm = (houseId: string | null, inFamily: boolean) => (
    <ActionForm action={addPerson} submit="Adicionar">
      <PersonFields person={{ inFamily, houseId }} families={choices} />
    </ActionForm>
  );

  const side = (h: (typeof houses)[number]) => ({
    id: h.id,
    name: h.name,
    mine: h.id === myHouseId,
    accounts: household.filter((m) => m.houseId === h.id && m.id !== user.id).map((m) => m.name),
    saved: people.filter((p) => p.houseId === h.id).map((p) => p.name),
  });
  const house = (h: (typeof houses)[number]) => {
    const leaves = residents(h.id);
    const elsewhere = families.filter((x) => x.id !== family?.id && x.houses.some((y) => y.id === h.id)).map((x) => x.name);
    const items: SheetItem[] = [
      ...(h.id === myHouseId && ownsMine
        ? [
            {
              label: "Convidar quem mora aqui",
              hint: "Para quem tem conta no app",
              panel: <PeopleInviter house={{ members: members.filter((m) => m.houseId === h.id).map((m) => m.id), invited: toHouse.map((i) => i.id) }} />,
            },
          ]
        : []),
      { label: "Adicionar pessoa", hint: "Só o nome, sem conta no app", panel: personForm(h.id, true) },
      ...((h.id === myHouseId ? ownsMine : !taken(h.id))
        ? [
            {
              label: "Editar casa",
              panel: (
                <ActionForm action={updateHouse} submit="Salvar" hidden={{ houseId: h.id }}>
                  <HouseFields name={h.name} address={h.address} />
                </ActionForm>
              ),
            },
          ]
        : []),
    ];
    // Entre duas casas, uma é a minha, e eu respondo por ela, ou ninguém com conta mora nelas.
    const others = houses.filter(
      (x) =>
        x.id !== h.id &&
        ([h.id, x.id].includes(myHouseId ?? "") ? ownsMine : !taken(h.id) && !taken(x.id)),
    );
    if (family && others.length)
      items.push({
        label: "Juntar com outra casa",
        hint: "Quando a mesma casa foi criada duas vezes",
        panel: <HouseJoiner house={side(h)} others={others.map(side)} />,
      });
    // A casa de quem tem conta entra e sai da família junto com a pessoa.
    if (family && !leaves.some((l) => l.kind === "account"))
      items.push({
        label: "Tirar da família",
        danger: true,
        panel: (
          <>
            <p>Quem mora nela continua na família, sem casa definida.</p>
            <ActionForm action={removeHouse} submit={`Tirar ${h.name}`} tone="danger" hidden={{ houseId: h.id, familyId: family.id }} />
          </>
        ),
      });
    return { ...h, leaves, elsewhere, items, owner: members.find((m) => m.houseId === h.id && m.ownsHouse) };
  };
  const branches = houses.map(house);
  const loose = residents(null);

  const familyForm = (submit: string) => (
    <ActionForm action={createFamily} submit={submit}>
      <label>
        Nome da família
        <input name="name" required maxLength={80} placeholder="Silva" autoComplete="off" />
      </label>
      <p className="hint">A sua casa entra nela. Depois você convida quem já tem conta e adiciona as outras casas.</p>
    </ActionForm>
  );
  const housePanel = family && (
    <ActionForm action={addHouse} submit="Salvar casa" hidden={{ familyId: family.id }}>
      <HouseFields />
    </ActionForm>
  );
  const familyItems: SheetItem[] = family
    ? [
        {
          label: "Nome e cidade",
          panel: (
            <ActionForm action={renameFamily} submit="Salvar" hidden={{ familyId: family.id }}>
              <label>
                Nome da família
                <input name="name" required maxLength={80} defaultValue={family.name} autoComplete="off" />
              </label>
              <label>
                Cidade <i>opcional</i>
                <input name="city" maxLength={80} defaultValue={family.city} placeholder="Recife" autoComplete="off" />
              </label>
              <p className="hint">A cidade aparece para as famílias amigas.</p>
            </ActionForm>
          ),
        },
        { label: "Criar outra família", hint: "A sua casa pode fazer parte de várias", panel: familyForm("Criar família") },
        {
          label: "Juntar com outra família",
          hint: "Quando a mesma família foi criada duas vezes",
          panel: (
            <>
              {families.length > 1 && (
                <ul className="menu">
                  {families
                    .filter((x) => x.id !== family.id)
                    .map((x) => (
                      <li key={x.id}>
                        <Link href={`/familia/juntar?para=${family.id}&de=${x.id}`}>
                          <span>
                            Trazer a família {x.name} para cá
                            <small>Você compara antes de confirmar</small>
                          </span>
                        </Link>
                      </li>
                    ))}
                </ul>
              )}
              <p>Alguém criou outra família? Convide essa pessoa: no aviso dela aparece “Comparar e juntar”.</p>
              <PeopleInviter family={{ id: family.id, members: family.members.map((m) => m.id), invited: sent.map((i) => i.toId) }} />
            </>
          ),
        },
        { label: "Famílias amigas", hint: "Ver a estante e as notas delas", href: "/amigos" },
        {
          label: "Sair da família",
          danger: true,
          panel: (
            <>
              <p>Seus livros, a sua casa e as pessoas que você cadastrou saem da família {family.name} e continuam com você.</p>
              <ActionForm action={leaveFamily} submit="Sair da família" tone="danger" hidden={{ familyId: family.id }} />
            </>
          ),
        },
      ]
    : [];

  return (
    <Screen block title={family ? `Família ${family.name}` : "Sua casa"} tagline="Toque em uma casa ou pessoa para editar">
      <FamilyTabs families={families} current={family?.id} />
      <Notices notices={notices} />
      {family && families.length > 1 && (
        <p className="same">
          {families.length === 2 ? "As duas são a mesma família?" : "Alguma é a mesma família?"}{" "}
          <Link href={`/familia/juntar?para=${family.id}&de=${families.find((x) => x.id !== family.id)!.id}`}>Comparar e juntar</Link>
        </p>
      )}

      <div className="tree-scroll">
        <div className="tree">
          {family && (
            <Sheet title={`Família ${family.name}`} triggerClass="node root" trigger={<b>{family.name}</b>} items={familyItems} />
          )}
          <ul className={family ? "branches" : "branches rootless"}>
            {branches.map((b) => (
              <li key={b.id} className={b.id === myHouseId ? "mine" : undefined}>
                <Sheet
                  title={b.name}
                  triggerClass="node house"
                  trigger={
                    <>
                      <i className="avatar" aria-hidden>
                        <svg viewBox="0 0 24 24">
                          <path d="M4 11l8-7 8 7M6 9.5V20h12V9.5" />
                        </svg>
                      </i>
                      <b>{b.name}</b>
                      {b.elsewhere.length > 0 && <small>também em {b.elsewhere.join(" e ")}</small>}
                    </>
                  }
                  items={b.items}
                >
                  <p className="hint">
                    {b.address || "Sem endereço"}
                    {b.owner && `. Responsável: ${b.owner.id === user.id ? "você" : b.owner.name}`}
                  </p>
                </Sheet>
                <ul className="leaves">
                  {b.leaves.map((l) => (
                    <li key={l.key}>
                      <PersonNode node={l} />
                    </li>
                  ))}
                  <li>
                    <Sheet title={`Adicionar em ${b.name}`} triggerClass="node" trigger={<Plus label="Pessoa" />} items={b.id === myHouseId && ownsMine ? b.items.slice(0, 2) : []}>
                      {!(b.id === myHouseId && ownsMine) && personForm(b.id, true)}
                    </Sheet>
                  </li>
                </ul>
              </li>
            ))}
            {loose.length > 0 && (
              <li>
                <span className="node house none">
                  <i className="avatar" aria-hidden>
                    ?
                  </i>
                  <b>Sem casa</b>
                </span>
                <ul className="leaves">
                  {loose.map((l) => (
                    <li key={l.key}>
                      <PersonNode node={l} />
                    </li>
                  ))}
                </ul>
              </li>
            )}
            {family && (
              <li>
                <Sheet title="Adicionar casa" triggerClass="node house" trigger={<Plus label="Casa" />}>
                  {housePanel}
                </Sheet>
              </li>
            )}
          </ul>
        </div>
      </div>

      {family ? (
        <Sheet title={`Convidar para a família ${family.name}`} trigger="Convidar quem tem conta" triggerClass="button main">
          <PeopleInviter family={{ id: family.id, members: family.members.map((m) => m.id), invited: sent.map((i) => i.toId) }} />
        </Sheet>
      ) : (
        <section className="card">
          <h2>Criar a família</h2>
          {familyForm("Criar família")}
        </section>
      )}
      {(sent.length + toHouse.length > 0 || wanted) && (
        <section className="card">
          <h2>Convites sem resposta</h2>
          <ul className="people">
            {wanted && (
              <li>
                <span className="who">
                  {wanted.name}
                  <small>Você pediu para morar nela</small>
                </span>
                <ActionForm action={cancelHouseRequest} submit="Cancelar" pendingLabel="Cancelando…" tone="quiet" />
              </li>
            )}
            {toHouse.map((i) => (
              <li key={i.id}>
                <span className="who">
                  {i.name}
                  <small>Para a sua casa</small>
                </span>
                <ActionForm action={cancelHouseInvite} submit="Cancelar" pendingLabel="Cancelando…" tone="quiet" hidden={{ toId: i.id }} />
              </li>
            ))}
            {sent.map((i) => (
              <li key={i.id}>
                <span className="who">{i.name}</span>
                <ActionForm action={cancelFamilyInvite} submit="Cancelar" pendingLabel="Cancelando…" tone="quiet" hidden={{ inviteId: i.id }} />
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="card outsiders">
        <h2>De fora da família</h2>
        <p className="hint">Amigos com conta e pessoas que pegam livros emprestados.</p>
        <ul>
          {outside.map((l) => (
            <li key={l.key}>
              <PersonNode node={l} />
            </li>
          ))}
          <li>
            <Sheet title="Buscar amigos" triggerClass="node" trigger={<Plus label="Amigo" />}>
              <PeopleInviter />
            </Sheet>
          </li>
          <li>
            <Sheet title="Alguém sem conta" triggerClass="node" trigger={<Plus label="Só o nome" />}>
              {personForm(null, false)}
            </Sheet>
          </li>
        </ul>
        {asked.length > 0 && (
          <ul className="people">
            {asked.map((a) => (
              <li key={a.id}>
                <span className="who">
                  {a.name}
                  <small>Pedido sem resposta</small>
                </span>
                <ActionForm action={cancelFriendRequest} submit="Cancelar" pendingLabel="Cancelando…" tone="quiet" hidden={{ toId: a.id }} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </Screen>
  );
}
