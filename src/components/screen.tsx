import Link from "next/link";
import type { ReactNode } from "react";
import { Bell } from "./bell";
import { Nav } from "./nav";

type Props = {
  /** Sem título, a própria página traz o seu. */
  title?: string;
  tagline?: string;
  back?: string;
  /** Fica acima do título. */
  hero?: ReactNode;
  children: ReactNode;
};

export function Screen({ title, tagline, back, hero, children }: Props) {
  return (
    <>
      <main className="screen">
        <header className="top">
          {back && (
            <Link href={back} className="back" aria-label="Voltar">
              <svg viewBox="0 0 24 24" aria-hidden>
                <path d="M15 5l-7 7 7 7" />
              </svg>
            </Link>
          )}
          <Link href="/" className="mark">
            estante
          </Link>
          <Bell />
        </header>
        {hero}
        {title && (
          <div className="headline">
            <h1>{title}</h1>
            {tagline && <p>{tagline}</p>}
          </div>
        )}
        {children}
      </main>
      <Nav />
    </>
  );
}
