import Link from "next/link";
import { redirect } from "next/navigation";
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
  setMemberHouse,
  updateHouse,
  updatePerson,
} from "@/app/actions";
import { ActionForm } from "@/components/action-form";
import { InviteButton } from "@/components/invite-button";
import { HouseSelect, PersonFields, type House } from "@/components/person-fields";
import { Screen } from "@/components/screen";
import { SignOut } from "@/components/sign-out";
import { getDb } from "@/db";
import { getFamily, getFriends, getHousehold, getMyHouse, getPeople, getSentInvites } from "@/lib/library";
import { requireUser } from "@/lib/session";

type Family = NonNullable<Awaited<ReturnType<typeof getFamily>>>;
type Saved = Awaited<ReturnType<typeof getPeople>>[number];

const HistoryLink = ({ who }: { who: string }) => (
  <Link href={`/emprestados/historico?quem=${encodeURIComponent(who)}`}>Histórico</Link>
);

const Avatar = ({ name }: { name: string }) => (
  <span className="avatar" aria-hidden>
    {name.slice(0, 1).toUpperCase()}
  </span>
);

function SavedPerson({ person, houses }: { person: Saved; houses: House[] }) {
  return (
    <li>
      <Avatar name={person.name} />
      <span className="who">
        {person.name}
        {person.contact && <small>{person.contact}</small>}
      </span>
      <HistoryLink who={`person:${person.id}`} />
      <details key={JSON.stringify(person)}>
        <summary>Editar</summary>
        <ActionForm action={updatePerson} submit="Salvar" hidden={{ personId: person.id }}>
          <PersonFields person={person} houses={houses} />
        </ActionForm>
        <p className="hint">Se apagar, o nome continua no histórico, sem contato nem endereço.</p>
        <ActionForm action={deletePerson} submit={`Apagar ${person.name}`} tone="danger" hidden={{ personId: person.id }} />
      </details>
    </li>
  );
}

function HouseFields({ house }: { house?: Family["houses"][number] }) {
  return (
    <>
      <label>
        Nome da casa
        <input name="name" required maxLength={80} placeholder="Casa da vó" autoComplete="off" defaultValue={house?.name} />
      </label>
      <label>
        Endereço <i>opcional</i>
        <input name="address" maxLength={300} autoComplete="off" defaultValue={house?.address} />
      </label>
    </>
  );
}

/** Quem mora em uma casa: primeiro quem tem conta, depois quem só foi cadastrado. */
function Residents({ members, people, houses, me }: { members: Family["members"]; people: Saved[]; houses: House[]; me: string }) {
  return (
    <ul className="people">
      {members.map((m) => (
        <li key={m.id}>
          <Avatar name={m.name} />
          <span className="who">
            {m.name}
            <small>{m.id === me ? "você" : "tem conta"}</small>
          </span>
          {m.id !== me && <HistoryLink who={`user:${m.id}`} />}
          {houses.length > 1 && (
            <details key={m.houseId}>
              <summary>{m.houseId ? "Mudar" : "Pôr em uma casa"}</summary>
              <ActionForm action={setMemberHouse} submit="Salvar" hidden={{ memberId: m.id }}>
                <HouseSelect houses={houses} value={m.houseId} />
              </ActionForm>
            </details>
          )}
        </li>
      ))}
      {people.map((p) => (
        <SavedPerson key={p.id} person={p} houses={houses} />
      ))}
    </ul>
  );
}

export default async function Pessoas() {
  const user = await requireUser("/pessoas");
  if (!(await getMyHouse(getDb(), user.id))) redirect("/casa?next=/pessoas");
  const [family, { members, houses }, friends, people] = await Promise.all([
    getFamily(getDb(), user.id),
    getHousehold(getDb(), user.id),
    getFriends(getDb(), user.id),
    getPeople(getDb(), user.id),
  ]);
  const relatives = people.filter((p) => p.inFamily);
  const sent = family ? await getSentInvites(getDb(), family.id) : [];
  const residents = (houseId: string | null) => ({
    members: members.filter((m) => m.houseId === houseId),
    people: relatives.filter((p) => p.houseId === houseId),
    houses,
    me: user.id,
  });
  const loose = residents(null);
  const others = people.filter((p) => !p.inFamily);

  return (
    <Screen title="Pessoas" tagline="Quem está aqui aparece na hora de emprestar">
      <section className="card">
        <h2>{family ? `Família ${family.name}` : "Família"}</h2>
        {!family && (
          <>
            <p>Dê um nome para a sua família. A sua casa entra nela, e depois você cadastra as outras e convida quem já tem conta.</p>
            <ActionForm action={createFamily} submit="Criar família">
              <label>
                Nome da família
                <input name="name" required maxLength={80} placeholder="Silva" autoComplete="off" />
              </label>
            </ActionForm>
          </>
        )}
        {houses.map((h) => (
          <div key={h.id} className="house">
            <h3>{h.name}</h3>
            {h.address && <p className="hint">{h.address}</p>}
            <Residents {...residents(h.id)} />
            <details key={h.name + h.address}>
              <summary>Editar casa</summary>
              <ActionForm action={updateHouse} submit="Salvar" hidden={{ houseId: h.id }}>
                <HouseFields house={h} />
              </ActionForm>
              <p className="hint">Se apagar, quem mora nela continua na família.</p>
              <ActionForm action={deleteHouse} submit={`Apagar ${h.name}`} tone="danger" hidden={{ houseId: h.id }} />
            </details>
          </div>
        ))}
        {loose.members.length + loose.people.length > 0 && (
          <div className="house">
            {houses.length > 0 && <h3>Sem casa definida</h3>}
            <Residents {...loose} />
          </div>
        )}
        {family && (
          <details key={`casas-${houses.length}`}>
            <summary className="button quiet">Cadastrar casa</summary>
            <ActionForm action={addHouse} submit="Salvar casa">
              <HouseFields />
            </ActionForm>
          </details>
        )}
        <details key={people.length}>
          <summary className="button quiet">Cadastrar pessoa</summary>
          <p className="hint">Ela não precisa ter conta no app.</p>
          <ActionForm action={addPerson} submit="Cadastrar">
            <PersonFields person={{ inFamily: true }} houses={houses} />
          </ActionForm>
        </details>
        {family && (
          <>
            <h2>Convidar para a família</h2>
            <div key={sent.length}>
              <ActionForm action={inviteByEmail} submit="Enviar convite" pendingLabel="Enviando…">
                <label>
                  E-mail da conta no app
                  <input name="email" type="email" required maxLength={254} autoComplete="off" />
                </label>
              </ActionForm>
            </div>
            <ul className="people">
              {sent.map((i) => (
                <li key={i.id}>
                  <Avatar name={i.email} />
                  <span className="who">
                    {i.email}
                    <small>esperando resposta</small>
                  </span>
                  <details>
                    <summary>Cancelar</summary>
                    <ActionForm action={cancelFamilyInvite} submit="Cancelar convite" tone="danger" hidden={{ inviteId: i.id }} />
                  </details>
                </li>
              ))}
            </ul>
            <InviteButton kind="familia" label="Ainda não tem conta? Criar link" />
            <p className="hint">Quem entra com a própria conta vê a mesma estante, empresta e dá baixa, em qualquer casa.</p>
            <details>
              <summary>Sair da família</summary>
              <p>Seus livros, a sua casa e as pessoas que você cadastrou saem da família e continuam com você.</p>
              <ActionForm action={leaveFamily} submit="Sair da família" tone="danger" />
            </details>
          </>
        )}
      </section>

      <section className="card">
        <h2>Amigos com conta</h2>
        <p className="hint">Eles veem sua estante e quais livros estão livres, mas não com quem está cada um.</p>
        <ul className="people">
          {friends.map((f) => (
            <li key={f.id}>
              <Avatar name={f.name} />
              <Link href={`/amigo/${f.id}`} className="who">
                {f.name}
              </Link>
              <HistoryLink who={`user:${f.id}`} />
              <details>
                <summary>Remover</summary>
                <ActionForm action={removeFriend} submit={`Remover ${f.name}`} tone="danger" hidden={{ friendId: f.id }} />
              </details>
            </li>
          ))}
        </ul>
        <InviteButton kind="amigo" label="Convidar um amigo" />
      </section>

      {others.length > 0 && (
        <section className="card">
          <h2>Outras pessoas</h2>
          <ul className="people">
            {others.map((p) => (
              <SavedPerson key={p.id} person={p} houses={houses} />
            ))}
          </ul>
        </section>
      )}

      <p className="hint account">
        Você entrou como {user.email}. <SignOut />
      </p>
    </Screen>
  );
}
