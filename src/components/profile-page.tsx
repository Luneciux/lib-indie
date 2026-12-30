import Link from "next/link";
import { notFound } from "next/navigation";
import { getDb } from "@/db";
import { formatDate } from "@/lib/dates";
import { excerpt } from "@/lib/essays";
import { getProfile, getProfileEssays } from "@/lib/profile";
import { getActivity } from "@/lib/profile-activity";
import { formatScore } from "@/lib/review-score";
import { getTaste, showsBible } from "@/lib/taste";
import { Avatar } from "./avatar";
import { BadgeGrid } from "./badge-grid";
import { Cover } from "./cover";
import { MoreList } from "./more-list";
import { BookOf, KINDS } from "./person-books";
import { ProfileEditor } from "./profile-editor";
import { ReaderCard } from "./reader-card";
import { Screen } from "./screen";
import { Sheet } from "./sheet";
import { SignOut } from "./sign-out";
import { YearSquares } from "./year-squares";

const monthYear = new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric", timeZone: "America/Sao_Paulo" });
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
  const [game, essays] = await Promise.all([getActivity(db, id), getProfileEssays(db, viewerId, p)]);
  const first = p.name.split(" ")[0]!;
  const numbers = [
    { label: game.streak === 1 ? "dia seguido" : "dias seguidos", value: game.streak },
    { label: "maior sequência", value: game.best },
    game.challenges > 0 && { label: game.challenges === 1 ? "disputa" : "disputas", value: game.challenges },
    game.wins > 0 && { label: game.wins === 1 ? "vitória" : "vitórias", value: game.wins },
  ].filter((n) => n !== false);
  const stats = [
    { label: p.books.read.length === 1 ? "livro lido" : "livros lidos", value: p.books.read.length },
    { label: "nota média", value: p.average === null ? "–" : formatScore(p.average) },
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
        {stats.map((s) => (
          <p key={s.label} className="card">
            <b>{s.value}</b>
            <small>{s.label}</small>
          </p>
        ))}
      </section>

      {p.isMe && <ReaderCard taste={await getTaste(db, id)} />}

      <section className="card level">
        <p className="big-score">{game.level.level}</p>
        <div>
          <b>Nível {game.level.level}</b>
          <progress max={game.level.to - game.level.from} value={game.points - game.level.from} aria-label="Caminho até o próximo nível" />
          <small>{game.points.toLocaleString("pt-BR")} pontos de leitura</small>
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

      {(p.isMe || game.won > 0) && (
        <section className="group">
          <h2>{game.won === 1 ? "1 badge" : `${game.won} badges`}</h2>
          {game.won > 0 ? <BadgeGrid badges={game.badges} name={p.isMe ? undefined : first} /> : <p className="hint">As que você ganhar lendo aparecem aqui.</p>}
          {p.isMe && (
            <Link href="/leitura#badges" className="button quiet">
              Ver as que faltam
            </Link>
          )}
        </section>
      )}

      {(p.isMe || essays.length > 0) && (
        <section className="group">
          <h2>{essays.length === 1 ? "1 resenha" : essays.length ? `${essays.length} resenhas` : "Resenhas"}</h2>
          {essays.length === 0 && <p className="hint">Abra um livro que você leu e conte o que achou, em texto ou áudio.</p>}
          <ul className="my-essays">
            {essays.map((e) => (
              <li key={e.bookId}>
                <Link href={e.href} className="card">
                  <Cover title={e.book.title} author={e.book.author} url={e.book.coverUrl} />
                  <span>
                    <b>{e.title}</b>
                    <small>
                      {e.book.title}, {formatDate(e.createdAt)}
                    </small>
                    <span>{excerpt(e.body, 140)}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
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
