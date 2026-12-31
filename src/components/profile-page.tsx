import Link from "next/link";
import { notFound } from "next/navigation";
import { Fragment } from "react";
import { getDb } from "@/db";
import { today } from "@/lib/dates";
import { getProfile, getProfileEssays } from "@/lib/profile";
import { getActivity } from "@/lib/profile-activity";
import { showsBible } from "@/lib/taste";
import { getBadges } from "@/lib/year-marks";
import { Avatar } from "./avatar";
import { EssayList } from "./essay-list";
import { LevelTile } from "./level-tile";
import { Medal } from "./medal";
import { MoreList } from "./more-list";
import { BookOf, KINDS } from "./person-books";
import { ProfileEditor } from "./profile-editor";
import { ReaderCard } from "./reader-card";
import { Screen } from "./screen";
import { Sheet } from "./sheet";
import { SignOut } from "./sign-out";
import { StreakFire } from "./streak-fire";
import { MedalList } from "./year-badges";
import { YearSquares } from "./year-squares";

const monthYear = new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric", timeZone: "America/Sao_Paulo" });
/** Quantas resenhas aparecem sem pedir para ver todas. */
const LATEST = 3;
const EMPTY = {
  read: "Nenhum livro marcado como lido ainda.",
  wants: "Nada na lista de quero ler ainda.",
  has: "Nenhum livro na estante ainda.",
};

/** Quem é a pessoa, o que está lendo e os livros dela. No meu, dá para editar. */
export async function ProfilePage({ viewerId, id }: { viewerId: string; id: string }) {
  const db = getDb();
  const p = await getProfile(db, viewerId, id);
  if (!p) notFound();
  const [game, essays, year] = await Promise.all([getActivity(db, id, { family: !p.isFriend }), getProfileEssays(db, viewerId, p), getBadges(db, id, { year: Number(today().slice(0, 4)), family: !p.isFriend })]);
  const wonNow = [...(year.goals?.badges.filter((b) => b.done).map((b) => ({ ...b, level: 1 })) ?? []), ...year.grown];
  const first = p.name.split(" ")[0]!;
  const numbers = [
    game.challenges > 0 && { label: game.challenges === 1 ? "disputa" : "disputas", value: game.challenges },
    game.wins > 0 && { label: game.wins === 1 ? "vitória" : "vitórias", value: game.wins },
  ].filter((n) => n !== false);
  const stats = [
    { label: p.books.read.length === 1 ? "livro lido" : "livros lidos", value: p.books.read.length },
    { label: "quer ler", value: p.books.wants.length },
    { label: p.books.has.length === 1 ? "livro na estante" : "livros na estante", value: p.books.has.length },
  ];
  const chips = [p.isFriend && "Amigo", p.house, ...p.families.map((f) => `Família ${f}`), ...p.genres.map((g) => `Lê ${g}`)].filter((c) => typeof c === "string");
  return (
    <Screen
      block
      back={p.isMe ? undefined : p.isFriend ? "/amigos" : "/familia"}
      hero={
        <section className="profile">
          <Avatar name={p.name} image={p.image} />
          <h1>{p.name}</h1>
          {p.about ? <p className="about-me">{p.about}</p> : p.isMe && <p className="hint">Escreva uma frase sobre você em Editar perfil.</p>}
          {chips.length > 0 && (
            <div className="chips wrap">
              {chips.map((c) => (
                <span key={c}>{c}</span>
              ))}
            </div>
          )}
          <p className="hint">No app desde {monthYear.format(p.since)}</p>
          {p.isMe ? (
            <Sheet title="Editar perfil" trigger="Editar perfil" triggerClass="button main small">
              <ProfileEditor name={p.name} about={p.about} image={p.image} ownPhoto={p.ownPhoto} accountPhoto={p.accountPhoto} />
            </Sheet>
          ) : (
            p.isFriend && (
              <Link href={`/amigos/${p.id}`} className="button main small">
                Pedir um livro emprestado
              </Link>
            )
          )}
        </section>
      }
    >
      <section className="stats" aria-label="Números">
        {stats.map((s, i) => (
          <Fragment key={s.label}>
            {i === 1 && <LevelTile level={game.level} points={game.points} xp={game.xp} name={p.isMe ? undefined : first} />}
            <p className="card">
              <b>{s.value}</b>
              <small>{s.label}</small>
            </p>
          </Fragment>
        ))}
      </section>

      {p.isMe && <ReaderCard userId={id} />}

      <section className="card">
        <h2>Ritmo de leitura</h2>
        <div className="streak-now">
          <StreakFire days={game.streak} />
          <p>
            <b>{game.streak === 0 ? "Sem sequência agora" : game.streak === 1 ? "1 dia seguido" : `${game.streak} dias seguidos`}</b>
            <small>{game.best > 0 ? `Maior sequência: ${game.best} ${game.best === 1 ? "dia" : "dias"}` : p.isMe ? "Leia hoje e acenda o foguinho" : "Ainda não marcou leitura"}</small>
          </p>
        </div>
        <ul className="numbers">
          {numbers.map((n) => (
            <li key={n.label}>
              <b>{n.value}</b> <small>{n.label}</small>
            </li>
          ))}
        </ul>
        {p.isMe && (
          <div className="pair">
            <Link href="/leitura" className="button quiet">
              Metas e disputas
            </Link>
            <Link href="/retrospectiva" className="button quiet">
              Minha retrospectiva
            </Link>
            <Link href="/perfil/limpar" className="button quiet">
              Limpar histórico
            </Link>
          </div>
        )}
      </section>

      {(p.isMe || game.days.books.length > 0) && (
        <YearSquares today={game.today} days={game.days.books} one="dia de leitura" many="dias de leitura" empty={<p className="hint">Cada dia em que você faz check-in de um livro acende um quadradinho.</p>} />
      )}
      {(await showsBible(getDb(), p.id)) && (p.isMe || game.days.bible.length > 0) && (
        <YearSquares
          today={game.today}
          days={game.days.bible}
          one="dia de leitura bíblica"
          many="dias de leitura bíblica"
          tone="lilac"
          empty={<p className="hint">Marque os capítulos que você lê, e o dia aparece aqui, separado dos outros livros.</p>}
        >
          {p.isMe && (
            <Link href="/biblia" className="button quiet">
              Marcar capítulos da Bíblia
            </Link>
          )}
        </YearSquares>
      )}

      {(p.isMe || game.won > 0 || wonNow.length > 0) && (
        <section className="card year-progress" id="badges">
          <h2>Badges de {year.year}</h2>
          <p>
            {year.won === 0 ? "Nenhuma neste ano ainda" : year.won === 1 ? "1 neste ano" : `${year.won} neste ano`}
            {game.won > 0 && `, ${game.won} de leitura desde sempre`}
          </p>
          {wonNow.length > 0 && (
            <span className="year-medals">
              {wonNow.slice(0, 12).map((b) => (
                <Medal key={`${b.id} ${b.name}`} icon={b.icon} tone={b.tone} level={b.level} />
              ))}
            </span>
          )}
          {p.isMe ? (
            <Link href="/perfil/ano" className="button quiet">
              Ver todas as badges
            </Link>
          ) : (
            <Sheet title={`Badges de ${first}`} trigger="Ver quais" triggerClass="button quiet">
              {wonNow.length > 0 && (
                <>
                  <h3>Em {year.year}</h3>
                  <MedalList badges={wonNow} />
                </>
              )}
              {game.badges.length > 0 && (
                <>
                  <h3>Desde sempre</h3>
                  <MedalList badges={game.badges} />
                </>
              )}
            </Sheet>
          )}
        </section>
      )}

      {(p.isMe || essays.length > 0) && (
        <section className="group">
          <h2>{essays.length > LATEST ? "Últimas resenhas" : "Resenhas"}</h2>
          {essays.length === 0 && <p className="hint">Abra um livro que você leu e conte o que achou, em texto ou áudio.</p>}
          <EssayList essays={essays.slice(0, LATEST)} />
          {essays.length > LATEST && (
            <Sheet title={p.isMe ? "Suas resenhas" : `Resenhas de ${first}`} trigger={`Ver as ${essays.length} resenhas`} triggerClass="button quiet">
              <EssayList essays={essays} />
            </Sheet>
          )}
        </section>
      )}

      {p.email && (
        <section className="card">
          <h2>Conta</h2>
          <p>
            {p.email}
            <br />
            <small className="hint">Só você vê o e-mail aqui.</small>
          </p>
          <Link href="/perfil/limpar">Limpar meu histórico de leitura</Link>
          <SignOut />
        </section>
      )}

      {[
        ...(p.reading.length ? [{ key: "reading", label: "Lendo agora", books: p.reading }] : []),
        ...KINDS.map(({ key, label }) => ({ key, label: p.isMe ? { read: "Já li", wants: "Quero ler", has: "Meus livros" }[key] : label, books: p.books[key] })),
      ].map(({ key, label, books }) => (
        <section key={key} className="group">
          <h2>{label}</h2>
          {books.length === 0 ? (
            <p className="hint">{EMPTY[key as keyof typeof EMPTY]}</p>
          ) : (
            <MoreList label={`${label} ${p.id}`} step={key === "has" ? 24 : 12} className="shelf tight" endless={key === "has"}>
              {books.map((b) => (
                <li key={b.key}>
                  <BookOf book={b} mine={!p.isFriend} />
                </li>
              ))}
            </MoreList>
          )}
        </section>
      ))}
    </Screen>
  );
}
