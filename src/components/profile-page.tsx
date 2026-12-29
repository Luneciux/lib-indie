import Link from "next/link";
import { notFound } from "next/navigation";
import { getDb } from "@/db";
import { getProfile } from "@/lib/profile";
import { formatScore } from "@/lib/review-score";
import { Avatar } from "./avatar";
import { MoreList } from "./more-list";
import { BookOf, KINDS } from "./person-books";
import { ProfileEditor } from "./profile-editor";
import { Screen } from "./screen";
import { Sheet } from "./sheet";
import { SignOut } from "./sign-out";

const monthYear = new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric", timeZone: "America/Sao_Paulo" });
const EMPTY = {
  read: "Nenhum livro marcado como lido ainda.",
  wants: "Nada na lista de quero ler ainda.",
  has: "Nenhum livro na estante ainda.",
};

/** Quem é a pessoa, o que está lendo e os livros dela. No meu, dá para editar. */
export async function ProfilePage({ viewerId, id }: { viewerId: string; id: string }) {
  const p = await getProfile(getDb(), viewerId, id);
  if (!p) notFound();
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
              <ProfileEditor name={p.name} about={p.about} image={p.image} ownPhoto={p.ownPhoto} />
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
      {[
        ...(p.reading.length ? [{ key: "reading", label: "Lendo agora", books: p.reading }] : []),
        ...KINDS.map(({ key, label }) => ({ key, label: p.isMe ? { read: "Já li", wants: "Quero ler", has: "Meus livros" }[key] : label, books: p.books[key] })),
      ].map(({ key, label, books }) => (
        <section key={key} className="reel">
          <h2>{label}</h2>
          {books.length === 0 ? (
            <p className="hint">{EMPTY[key as keyof typeof EMPTY]}</p>
          ) : (
            <MoreList label={`${label} ${p.id}`} step={12}>
              {books.map((b) => (
                <li key={b.key}>
                  <BookOf book={b} mine={!p.isFriend} />
                </li>
              ))}
            </MoreList>
          )}
        </section>
      ))}
      {p.email && (
        <section className="card">
          <h2>Conta</h2>
          <p>
            {p.email}
            <br />
            <small className="hint">Só você vê o e-mail aqui.</small>
          </p>
          <SignOut />
        </section>
      )}
    </Screen>
  );
}
