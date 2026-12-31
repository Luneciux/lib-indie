import Link from "next/link";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import {
  addHouse,
  cancelFamilyInvite,
  cancelFriendRequest,
  cancelHouseInvite,
  cancelHouseRequest,
  createFamily,
  deleteFamily,
  deletePerson,
  leaveFamily,
  passFamily,
  passHouse,
  removeFriend,
  removeHouse,
  removeMember,
  removeResident,
  renameFamily,
  setAdmin,
  setJointBooks,
  setMyHouse,
  setSharesBooks,
  setSolo,
  updateHouse,
} from "@/app/actions";
import { ActionForm } from "@/components/action-form";
import { FamilyGraph, HouseIcon } from "@/components/family-graph";
import { FamilyTabs } from "@/components/family-tabs";
import { HouseFinder } from "@/components/house-finder";
import { HouseJoiner } from "@/components/house-joiner";
import { InviteButton } from "@/components/invite-button";
import { Notices } from "@/components/notices";
import { PeopleInviter } from "@/components/people-inviter";
import { PersonForm } from "@/components/person-form";
import { PersonNode, type Node } from "@/components/person-node";
import { Screen } from "@/components/screen";
import { Sheet, type SheetItem } from "@/components/sheet";
import { getDb } from "@/db";
import { getFriendBooks } from "@/lib/friends";
import { previewMyBooks } from "@/lib/family-roles";
import { getMyHouseRequest, getResidents } from "@/lib/house-owner";
import {
  familyChoices,
  getFriends,
  getHousehold,
  getNotices,
  getPeople,
  getSentFriendRequests,
  getSentHouseInvites,
  getSentInvites,
  getShelf,
} from "@/lib/library";
import { requireUser } from "@/lib/session";
import { getSetup } from "@/lib/setup";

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

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
/** Contagem ao lado do nome, só na árvore vertical do celular. */
const People = ({ n }: { n: number }) => <small className="count">{count(n, "pessoa", "pessoas")}</small>;

const NoHouse = ({ people }: { people: number }) => (
  <span className="node house none">
    <i className="avatar" aria-hidden>
      ?
    </i>
    <b>Sem casa</b>
    <People n={people} />
  </span>
);

const Plus = ({ label }: { label: ReactNode }) => (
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
  const setup = await getSetup(db, user.id);
  if (!setup.hasHouse) redirect("/casa?next=/familia");
  const [{ f }, { families, houses: allHouses, members: household }, friends, everyone, shelf, notices, asked, toHouse, wanted, roommates, friendBooks] = await Promise.all([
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
    getFriendBooks(db, user.id),
  ]);
  const family = families.find((x) => x.id === f) ?? families[0] ?? null;
  const relatives = family?.members ?? [];
  const myself = relatives.find((m) => m.id === user.id);
  const owner = myself?.role === "dono";
  const admin = owner || myself?.role === "admin";
  const roleOf = (id: string) => relatives.find((m) => m.id === id)?.role;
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
  const preview = family && myself?.sharesBooks === false ? await previewMyBooks(db, user.id, family.id) : null;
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
  /** O que o dono e os admins da família podem fazer com quem está nela. */
  const govern = (m: (typeof members)[number]): SheetItem[] => {
    const role = roleOf(m.id);
    if (!family || !role) return [];
    const hidden = { familyId: family.id, userId: m.id };
    return [
      ...(owner
        ? [
            {
              label: role === "admin" ? "Tirar o admin" : "Dar admin",
              hint: role === "admin" ? "Volta a ser membro da família" : "Pode convidar, tirar membros e cuidar das casas",
              panel: (
                <>
                  <p>O admin convida pessoas, tira membros e cuida das casas. Só você muda o nome, apaga a família e dá admin.</p>
                  <ActionForm
                    action={setAdmin}
                    submit={role === "admin" ? `Tirar o admin de ${m.name}` : `Dar admin para ${m.name}`}
                    hidden={{ ...hidden, ...(role !== "admin" && { admin: "on" }) }}
                  />
                </>
              ),
            },
            {
              label: "Passar a família para esta pessoa",
              hint: "Ela vira dona, e você continua como admin",
              panel: (
                <>
                  <p>Só quem é dono pode mudar o nome, apagar a família e dar admin. Você não consegue desfazer isso sozinho.</p>
                  <ActionForm action={passFamily} submit={`Passar para ${m.name}`} hidden={hidden} />
                </>
              ),
            },
          ]
        : []),
      ...(owner || (admin && role === "membro")
        ? [
            {
              label: "Tirar da família",
              danger: true,
              panel: (
                <>
                  <p>
                    A conta, a casa e os livros continuam com {m.name}, mas saem da família {family.name}.
                  </p>
                  <ActionForm action={removeMember} submit={`Tirar ${m.name}`} tone="danger" hidden={hidden} />
                </>
              ),
            },
          ]
        : []),
    ];
  };
  const profileOf = (id: string): SheetItem => ({ label: "Ver perfil", href: `/perfil/${id}` });
  const account = (m: (typeof members)[number]): Node => {
    const isMe = m.id === user.id;
    const role = roleOf(m.id);
    return {
      key: `user:${m.id}`,
      name: isMe ? "Você" : m.name,
      initial: m.name,
      image: m.image,
      kind: "account",
      tag: role === "dono" ? "dono" : role === "admin" ? "admin" : undefined,
      note: [
        isMe ? `${m.name}, é a sua conta` : "Tem conta no app",
        role === "dono" && "dono da família",
        role === "admin" && "admin da família",
        m.ownsHouse && "responsável pela casa",
        family && relatives.some((r) => r.id === m.id && !r.sharesBooks) && "ainda não mostra os livros aqui",
        family && !relatives.some((r) => r.id === m.id) && "não está nesta família",
      ]
        .filter(Boolean)
        .join(", "),
      books: lent.filter((b) => b.loan!.borrowerId === m.id),
      items: isMe
        ? [
            profileOf(m.id),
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
        : [profileOf(m.id), history(`user:${m.id}`), ...govern(m), ...(ownsMine && m.houseId === myHouseId ? manage(m) : [])],
    };
  };
  const saved = (p: (typeof people)[number]): Node => ({
    key: `person:${p.id}`,
    name: p.name,
    image: p.image,
    kind: p.inFamily ? "saved" : "outside",
    note: [p.contact, p.address].filter(Boolean).join(", ") || (p.inFamily ? "Sem conta no app" : "De fora da família"),
    books: lent.filter((b) => b.loan!.personId === p.id),
    items: [
      {
        label: "Editar",
        hint: "Foto, nome, casa e contato",
        panel: <PersonForm person={p} families={choices} />,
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
    note: "Amigo com conta. Vocês veem o que o outro leu, quer ler e tem.",
    reads: friendBooks.find((b) => b.id === f.id),
    books: lent.filter((b) => b.loan!.borrowerId === f.id),
    items: [
      profileOf(f.id),
      { label: "Pedir um livro emprestado", hint: "Escolha entre os livros da pessoa", href: `/amigos/${f.id}` },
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
      image: everyone.find((p) => p.id === personId)?.image,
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
    <PersonForm person={{ inFamily, houseId }} families={choices} />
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
              hint: "Entra direto na casa e na família, sem criar nada",
              panel: <PeopleInviter house={{ members: members.filter((m) => m.houseId === h.id).map((m) => m.id), invited: toHouse.map((i) => i.id) }} />,
            },
            {
              label: h.jointBooks ? "Voltar a separar os livros" : "Tornar os livros de todos da casa",
              hint: h.jointBooks ? "Agora os livros são de todos que moram aqui" : "Agora cada livro é de quem adicionou",
              panel: h.jointBooks ? (
                <>
                  <p>Cada livro volta a ser de quem adicionou. Se outra pessoa da casa mexer nele, o dono recebe um aviso e pode desfazer.</p>
                  <ActionForm action={setJointBooks} submit="Separar os livros" tone="quiet" />
                </>
              ) : (
                <>
                  <p>Vale para os livros que já estão na estante e para os próximos. Quem mora em {h.name} edita, empresta e escolhe quem pode ver, sem avisos. No perfil, todos aparecem com a mesma estante, também para os amigos de cada um.</p>
                  <p className="hint">
                    Livro escondido continua só de quem escondeu. Se alguém tirar um livro da estante, quem adicionou ainda confirma. Quem se mudar leva os livros que adicionou.
                  </p>
                  <ActionForm action={setJointBooks} submit="Tornar de todos" hidden={{ joint: "on" }} />
                </>
              ),
            },
          ]
        : []),
      { label: "Adicionar pessoa", hint: "Nome e foto, sem conta no app", panel: personForm(h.id, true) },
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
    if (family && admin && !leaves.some((l) => l.kind === "account"))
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
  const branchOf = (id: string) => {
    const b = house(houses.find((h) => h.id === id)!);
    return {
      people: b.leaves,
      node: (
        <div className={b.id === myHouseId ? "mine" : undefined}>
          <Sheet
            title={b.name}
            triggerClass="node house"
            trigger={
              <>
                <HouseIcon />
                <b>{b.name}</b>
                {b.elsewhere.length > 0 && <small>também em {b.elsewhere.join(" e ")}</small>}
                <People n={b.leaves.length} />
              </>
            }
            items={b.items}
          >
            <p className="hint">
              {b.address || "Sem endereço"}
              {b.jointBooks && ". Os livros são de todos que moram aqui"}
              {b.owner && `. Responsável: ${b.owner.id === user.id ? "você" : b.owner.name}`}
            </p>
          </Sheet>
        </div>
      ),
    };
  };
  const loose = residents(null);
  const total = houses.reduce((sum, h) => sum + residents(h.id).length, loose.length);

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
    <>
      <HouseFinder familyId={family.id} />
      <details>
        <summary>Ninguém dela tem conta? Criar a casa</summary>
        <ActionForm action={addHouse} submit="Salvar casa" hidden={{ familyId: family.id }}>
          <HouseFields />
        </ActionForm>
      </details>
    </>
  );
  const inviter = family && admin && (
    <PeopleInviter family={{ id: family.id, members: family.members.map((m) => m.id), invited: sent.map((i) => i.toId) }} />
  );
  const shares = myself?.sharesBooks !== false;
  const familyItems: SheetItem[] = family
    ? [
        ...(owner ? [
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
            </ActionForm>
          ),
        },
        ] : []),
        ...(shares
          ? [
              {
                label: "Parar de mostrar os meus livros",
                hint: "Você continua na família e vendo os dela",
                panel: (
                  <>
                    <p>Os seus livros somem da estante da família {family.name}. Quem mora com você continua vendo.</p>
                    <ActionForm action={setSharesBooks} submit="Parar de mostrar" hidden={{ familyId: family.id }} />
                  </>
                ),
              },
            ]
          : []),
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
              {inviter}
            </>
          ),
        },
        {
          label: "Sair da família",
          danger: true,
          panel: (
            <>
              <p>Seus livros, a sua casa e as pessoas que você cadastrou saem da família {family.name} e continuam com você.</p>
              {owner && family.members.length > 1 && <p>Você é dono desta família. Se sair sem passar para alguém, ela fica com o admin mais antigo ou com quem entrou primeiro.</p>}
              <ActionForm action={leaveFamily} submit="Sair da família" tone="danger" hidden={{ familyId: family.id }} />
            </>
          ),
        },
        ...(owner
          ? [
              {
                label: "Apagar a família",
                danger: true,
                panel: (
                  <>
                    <p>
                      A família {family.name} acaba para todo mundo. Contas, casas e livros continuam com cada um, mas ninguém vê mais a estante dos
                      outros por ela. Não dá para desfazer.
                    </p>
                    <ActionForm action={deleteFamily} submit={`Apagar a família ${family.name}`} tone="danger" hidden={{ familyId: family.id }} />
                  </>
                ),
              },
            ]
          : []),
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

      {family ? (
        <FamilyGraph
          byHouse
          families={[
            {
              id: family.id,
              houses,
              node: (
                <>
                  <Sheet title={`Família ${family.name}`} triggerClass="node root" trigger={<b>{family.name}</b>} items={familyItems} />
                  <small className="count">
                    {count(houses.length, "casa", "casas")} · {count(total, "pessoa", "pessoas")}
                  </small>
                </>
              ),
            },
          ]}
          loose={loose.length ? [family.id] : []}
          branch={(id, isLoose) => (isLoose ? { node: <NoHouse people={loose.length} />, people: loose } : branchOf(id))}
          extra={
            admin && (
              <Sheet title="Adicionar casa" triggerClass="node house" trigger={<Plus label={<><span className="wide">Casa</span><span className="count">Adicionar casa</span></>} />}>
                {housePanel}
              </Sheet>
            )
          }
        />
      ) : (
        <FamilyGraph byHouse families={[{ id: "", houses, node: null }]} loose={[]} branch={branchOf} />
      )}

      {preview && family && (
        <section className="card notice">
          <h2>Seus livros ainda não aparecem aqui</h2>
          <p>
            {preview.total === 0
              ? "Quando você adicionar livros, eles só entram nesta família depois que você tocar no botão."
              : `Você tem ${preview.total} ${preview.total === 1 ? "livro" : "livros"} para juntar à estante da família ${family.name}.`}
            {preview.repeated.length > 0 &&
              ` ${preview.repeated.length} ${preview.repeated.length === 1 ? "já existe lá e vira mais um exemplar" : "já existem lá e viram mais um exemplar de cada"}: ${preview.repeated.slice(0, 5).join(", ")}${preview.repeated.length > 5 ? "…" : "."}`}
          </p>
          <ActionForm action={setSharesBooks} submit="Mostrar os meus livros" hidden={{ familyId: family.id, shares: "on" }} />
          <Link href="/adicionar" className="button quiet">
            Adicionar livros
          </Link>
        </section>
      )}

      {family && admin ? (
        <section className="card">
          <h2>Chamar alguém para a família</h2>
          <p className="hint">Mande o link por mensagem. A pessoa entra, dá um nome para a casa dela e pronto. Os livros podem vir depois.</p>
          <InviteButton kind="familia" familyId={family.id} label="Convidar por link" />
          <Sheet title={`Convidar para a família ${family.name}`} trigger="Buscar quem já tem conta" triggerClass="button quiet">
            {inviter}
          </Sheet>
        </section>
      ) : family ? (
        <p className="hint">
          Quem convida é o dono ou um admin: {relatives.filter((m) => m.role !== "membro").map((m) => m.name).join(", ")}.
        </p>
      ) : (
        <section className="card">
          <h2>Criar a família</h2>
          {familyForm("Criar família")}
        </section>
      )}
      {setup.alone && (
        <section className="card">
          <h2>{setup.solo ? "Você está usando só o catálogo" : "Só quer o seu catálogo?"}</h2>
          <p className="hint">
            {setup.solo
              ? "A aba Família volta sozinha quando você entrar em uma, ou quando tocar no botão."
              : "A aba Família dá lugar às suas listas. A casa, os livros e o resto continuam guardados, e dá para voltar quando quiser."}
          </p>
          <ActionForm
            action={setSolo}
            submit={setup.solo ? "Voltar a mostrar a aba Família" : "Usar só o catálogo"}
            tone="quiet"
            hidden={{ next: setup.solo ? "/familia" : "/", ...(!setup.solo && { solo: "on" }) }}
          />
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
                {admin && <ActionForm action={cancelFamilyInvite} submit="Cancelar" pendingLabel="Cancelando…" tone="quiet" hidden={{ inviteId: i.id }} />}
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="card outsiders">
        <h2>De fora da família</h2>
        <p className="hint">Amigos com conta e pessoas que pegam livros emprestados. Toque em um amigo para ver o que ele lê.</p>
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
