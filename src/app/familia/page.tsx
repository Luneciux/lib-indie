import Link from "next/link";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import {
  addHouse,
  addPerson,
  cancelFamilyInvite,
  createFamily,
  deleteHouse,
  deletePerson,
  inviteByEmail,
  leaveFamily,
  removeFriend,
  renameFamily,
  setMemberHouse,
  updateHouse,
  updatePerson,
} from "@/app/actions";
import { ActionForm } from "@/components/action-form";
import { Cover } from "@/components/cover";
import { FamilyInvites } from "@/components/family-invites";
import { InviteButton } from "@/components/invite-button";
import { HouseSelect, PersonFields } from "@/components/person-fields";
import { Screen } from "@/components/screen";
import { Sheet, type SheetItem } from "@/components/sheet";
import { getDb } from "@/db";
import { layoutTree, type Spot } from "@/lib/family-tree";
import {
  getFamily,
  getFamilyInvites,
  getFriends,
  getHousehold,
  getMyHouse,
  getPeople,
  getSentInvites,
  getShelf,
  type ShelfBook,
} from "@/lib/library";
import { requireUser } from "@/lib/session";

type Kind = "account" | "saved" | "outside";
type Node = { key: string; name: string; kind: Kind; note: string; items: SheetItem[]; books: ShelfBook[] };

const place = ({ x, y }: Spot, size: number) => ({ left: `${(x / size) * 100}%`, top: `${(y / size) * 100}%` });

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

/** Os livros que estão com a pessoa agora. */
function Holding({ books }: { books: ShelfBook[] }) {
  if (!books.length) return null;
  return (
    <ul className="rows">
      {books.map((b) => (
        <li key={b.id}>
          <Link href={`/livro/${b.id}`} className="row">
            <Cover title={b.title} author={b.author} url={b.coverUrl} />
            <span>
              <b>{b.title}</b>
              <small>está com a pessoa</small>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export default async function Familia() {
  const user = await requireUser("/familia");
  const db = getDb();
  if (!(await getMyHouse(db, user.id))) redirect("/casa?next=/familia");
  const [family, { members, houses }, friends, people, shelf, invites] = await Promise.all([
    getFamily(db, user.id),
    getHousehold(db, user.id),
    getFriends(db, user.id),
    getPeople(db, user.id),
    getShelf(db, user.id),
    getFamilyInvites(db, user.id),
  ]);
  const sent = family ? await getSentInvites(db, family.id) : [];
  const history = (who: string): SheetItem => ({
    label: "Histórico",
    href: `/emprestados/historico?quem=${encodeURIComponent(who)}`,
  });
  const lent = shelf.filter((b) => b.loan);

  const account = (m: (typeof members)[number]): Node => {
    const items: SheetItem[] = m.id === user.id ? [] : [history(`user:${m.id}`)];
    if (houses.length > 1)
      items.unshift({
        label: "Mudar de casa",
        panel: (
          <ActionForm action={setMemberHouse} submit="Salvar" hidden={{ memberId: m.id }}>
            <HouseSelect houses={houses} value={m.houseId} />
          </ActionForm>
        ),
      });
    return {
      key: `user:${m.id}`,
      name: m.id === user.id ? "Você" : m.name,
      kind: "account",
      note: m.id === user.id ? `${m.name}, é a sua conta` : "Tem conta no app",
      items,
      books: lent.filter((b) => b.loan!.borrowerId === m.id),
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
            <PersonFields person={p} houses={houses} />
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
    kind: "outside",
    note: "Amigo com conta: vê sua estante, mas não com quem está cada livro",
    books: lent.filter((b) => b.loan!.borrowerId === f.id),
    items: [
      { label: "Ver a estante", href: `/amigo/${f.id}` },
      history(`user:${f.id}`),
      {
        label: "Remover dos amigos",
        danger: true,
        panel: <ActionForm action={removeFriend} submit={`Remover ${f.name}`} tone="danger" hidden={{ friendId: f.id }} />,
      },
    ],
  });
  // Quem está com um livro mas já não está no cadastro: só o nome.
  const known = new Set([...members, ...friends].map((p) => p.id));
  const nameless = lent.filter((b) => !b.loan!.personId && !(b.loan!.borrowerId && known.has(b.loan!.borrowerId)));
  const justNames = [...new Set(nameless.map((b) => b.loan!.borrowerName))].map(
    (name): Node => ({
      key: `nome:${name.toLowerCase()}`,
      name,
      kind: "outside",
      note: "De fora da família",
      items: [],
      books: nameless.filter((b) => b.loan!.borrowerName === name),
    }),
  );

  const residents = (houseId: string | null) => [
    ...members.filter((m) => m.houseId === houseId).map(account),
    ...people.filter((p) => p.inFamily && p.houseId === houseId).map(saved),
  ];
  const outside = [
    ...friends.filter((f) => !members.some((m) => m.id === f.id)).map(friend),
    ...people.filter((p) => !p.inFamily).map(saved),
    ...justNames,
  ];
  const newPerson = (houseId: string | null, inFamily: boolean): SheetItem => ({
    label: inFamily ? "Adicionar pessoa" : "Adicionar alguém de fora",
    hint: "Não precisa ter conta no app",
    panel: (
      <ActionForm action={addPerson} submit="Adicionar">
        <PersonFields person={{ inFamily, houseId }} houses={houses} />
      </ActionForm>
    ),
  });

  type Group = { key: string; name: string; note: string; items: SheetItem[]; leaves: Node[]; kind: "house" | "loose" | "outside" };
  const groups: Group[] = houses.map((h) => {
    const leaves = residents(h.id);
    const items: SheetItem[] = [
      newPerson(h.id, true),
      {
        label: "Editar casa",
        panel: (
          <ActionForm action={updateHouse} submit="Salvar" hidden={{ houseId: h.id }}>
            <HouseFields name={h.name} address={h.address} />
          </ActionForm>
        ),
      },
    ];
    // A casa onde eu moro não pode ser apagada.
    if (!members.some((m) => m.id === user.id && m.houseId === h.id))
      items.push({
        label: "Apagar casa",
        danger: true,
        panel: (
          <>
            <p>Quem mora nela continua na família.</p>
            <ActionForm action={deleteHouse} submit={`Apagar ${h.name}`} tone="danger" hidden={{ houseId: h.id }} />
          </>
        ),
      });
    return { key: h.id, name: h.name, note: h.address || "Sem endereço", items, leaves, kind: "house" };
  });
  const loose = residents(null);
  if (loose.length)
    groups.push({ key: "sem-casa", name: "Sem casa", note: "Da família, sem casa definida", items: [], leaves: loose, kind: "loose" });
  if (outside.length)
    groups.push({
      key: "fora",
      name: "De fora",
      note: "Amigos e pessoas que pegam livros, mas não são da família",
      items: [newPerson(null, false)],
      leaves: outside,
      kind: "outside",
    });

  const tree = layoutTree(groups);
  const invitePanel: ReactNode = (
    <>
      <ActionForm action={inviteByEmail} submit="Enviar convite" pendingLabel="Enviando…">
        <label>
          E-mail da conta no app
          <input name="email" type="email" required maxLength={254} autoComplete="off" />
        </label>
      </ActionForm>
      <p className="hint">O convite aparece no sino da pessoa. Ela entra trazendo a própria casa.</p>
      <InviteButton kind="familia" label="Ainda não tem conta? Criar link" />
    </>
  );
  const familyItems: SheetItem[] = family
    ? [
        { label: "Convidar para a família", hint: "Pelo e-mail ou por link", panel: invitePanel },
        newPerson(null, true),
        {
          label: "Adicionar casa",
          panel: (
            <ActionForm action={addHouse} submit="Salvar casa">
              <HouseFields />
            </ActionForm>
          ),
        },
        {
          label: "Mudar o nome",
          panel: (
            <ActionForm action={renameFamily} submit="Salvar">
              <label>
                Nome da família
                <input name="name" required maxLength={80} defaultValue={family.name} autoComplete="off" />
              </label>
            </ActionForm>
          ),
        },
        {
          label: "Sair da família",
          danger: true,
          panel: (
            <>
              <p>Seus livros, a sua casa e as pessoas que você cadastrou saem da família e continuam com você.</p>
              <ActionForm action={leaveFamily} submit="Sair da família" tone="danger" />
            </>
          ),
        },
      ]
    : [newPerson(houses[0]?.id ?? null, true), newPerson(null, false)];

  return (
    <Screen tone="pink" title={family ? `Família ${family.name}` : "Sua família"} tagline="Toque em uma casa ou pessoa para editar">
      <FamilyInvites invites={invites} />
      <div className="tree-scroll">
        <div className="tree" style={{ width: tree.size }}>
          <svg viewBox={`0 0 ${tree.size} ${tree.size}`} aria-hidden>
            {tree.branches.map((b) => (
              <g key={b.key} className={b.kind}>
                <line x1={tree.center.x} y1={tree.center.y} x2={b.spot.x} y2={b.spot.y} />
                {b.leaves.map((l) => (
                  <line key={l.key} x1={b.spot.x} y1={b.spot.y} x2={l.spot.x} y2={l.spot.y} />
                ))}
              </g>
            ))}
          </svg>
          <div className="node root" style={place(tree.center, tree.size)}>
            <Sheet title={family ? `Família ${family.name}` : "Sua família"} trigger={<b>{family?.name ?? "Você"}</b>} triggerClass="" items={familyItems} />
          </div>
          {tree.branches.map((b) => (
            <div key={b.key} className="branch">
              <div className={`node group ${b.kind} ${b.spot.y < tree.center.y - tree.size * 0.15 ? "up" : ""}`} style={place(b.spot, tree.size)}>
                <Sheet
                  title={b.name}
                  triggerClass=""
                  trigger={
                    <>
                      <i>
                        <svg viewBox="0 0 24 24" aria-hidden>
                          <path d={b.kind === "house" ? "M4 11l8-7 8 7M6 9.5V20h12V9.5" : "M7 12h.01M12 12h.01M17 12h.01"} />
                        </svg>
                      </i>
                      <span>{b.name}</span>
                    </>
                  }
                  items={b.items}
                >
                  <p className="hint">{b.note}</p>
                </Sheet>
              </div>
              {b.leaves.map((l) => (
                <div key={l.key} className={`node ${l.kind}`} style={place(l.spot, tree.size)}>
                  <Sheet
                    title={l.name}
                    triggerClass=""
                    trigger={
                      <>
                        <i aria-hidden>{l.name.slice(0, 1).toUpperCase()}</i>
                        {l.books.length > 0 && (
                          <em aria-label={`, com ${l.books.length} ${l.books.length === 1 ? "livro" : "livros"}`}>{l.books.length}</em>
                        )}
                        <span>{l.name}</span>
                      </>
                    }
                    items={l.items}
                  >
                    <p className="hint">{l.note}</p>
                    <Holding books={l.books} />
                  </Sheet>
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
      <ul className="legend">
        <li className="account">Com conta</li>
        <li className="saved">Só o nome</li>
        <li className="outside">De fora</li>
        <li className="count">Livros com a pessoa</li>
      </ul>

      {!family && (
        <section className="card">
          <h2>Criar a família</h2>
          <p className="hint">A sua casa entra nela. Depois você adiciona as outras casas e convida quem já tem conta.</p>
          <ActionForm action={createFamily} submit="Criar família">
            <label>
              Nome da família
              <input name="name" required maxLength={80} placeholder="Silva" autoComplete="off" />
            </label>
          </ActionForm>
        </section>
      )}
      <div className="pair">
        <Sheet title="Adicionar" trigger="Adicionar" triggerClass="button main" items={family ? [newPerson(null, true), newPerson(null, false), familyItems[2]!] : familyItems} />
        {family && (
          <Sheet title="Convidar para a família" trigger="Convidar" triggerClass="button quiet">
            {invitePanel}
          </Sheet>
        )}
      </div>
      {sent.length > 0 && (
        <section className="card">
          <h2>Convites sem resposta</h2>
          <ul className="people">
            {sent.map((i) => (
              <li key={i.id}>
                <span className="who">{i.email}</span>
                <ActionForm action={cancelFamilyInvite} submit="Cancelar" pendingLabel="Cancelando…" tone="quiet" hidden={{ inviteId: i.id }} />
              </li>
            ))}
          </ul>
        </section>
      )}
      <section className="card">
        <h2>Amigos</h2>
        <p className="hint">Um amigo com conta vê sua estante e quais livros estão livres, mas não com quem está cada um.</p>
        <InviteButton kind="amigo" label="Convidar um amigo" />
      </section>
    </Screen>
  );
}
