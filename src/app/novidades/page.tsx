import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { FeatureGroups } from "@/components/feature-groups";
import { Mark } from "@/components/mark";
import { Screen } from "@/components/screen";
import { formatDay } from "@/lib/dates";
import { getDb } from "@/db";
import { idOf, NEWS, newsByDay } from "@/lib/news";
import { currentUser } from "@/lib/session";
import { showsBible } from "@/lib/taste";

const TITLE = "Novidades e funções";
const ABOUT = "O que mudou em cada dia e tudo o que o app faz";

export const metadata: Metadata = { title: `${TITLE} | Minha estante`, description: `${ABOUT}.` };

/** Aberta para todo mundo. Quem entrou na conta também tem os caminhos para cada função. */
export default async function Novidades() {
  const user = await currentUser();
  const bible = !user || (await showsBible(getDb(), user.id));
  const content = (
    <>
      <nav className="segments" aria-label="Partes da página">
        <a href="#novidades">Novidades</a>
        <a href="#funcoes">Funções</a>
      </nav>
      <section className="releases" id="novidades">
        <h2>Novidades</h2>
        {newsByDay(NEWS.filter((n) => bible || !n.bible)).map(({ day, items }) => (
          <section key={day}>
            <h3>{formatDay(day)}</h3>
            <ul>
              {items.map((n) => (
                <li key={idOf(n)}>
                  {user && n.href && n.href !== "/novidades" ? <Link href={n.href}>{n.title}</Link> : <b>{n.title}</b>}
                  <span>{n.text}</span>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </section>
      <section className="all-features" id="funcoes">
        <h2>Funções</h2>
        <FeatureGroups open links={Boolean(user)} />
      </section>
    </>
  );
  if (user)
    return (
      <Screen block title={TITLE} tagline={ABOUT} back="/">
        {content}
      </Screen>
    );
  return <Visitor>{content}</Visitor>;
}

const Visitor = ({ children }: { children: ReactNode }) => (
  <main className="screen">
    <div className="head block">
      <header className="landing-top">
        <Link href="/" className="mark">
          <Mark />
        </Link>
        <Link href="/entrar" className="button quiet small">
          Entrar
        </Link>
      </header>
      <div className="headline">
        <h1>{TITLE}</h1>
        <p>{ABOUT}</p>
      </div>
    </div>
    {children}
    <section className="closing">
      <Link href="/entrar" className="button main">
        Montar a minha estante
      </Link>
      <p className="hint">
        <Link href="/privacidade">Privacidade</Link> · <Link href="/termos">Termos</Link>
      </p>
    </section>
  </main>
);
