import Link from "next/link";
import type { ReactNode } from "react";
import { Nav } from "./nav";

type Props = {
  /** Sem título, a própria página traz o seu. */
  title?: string;
  tagline?: string;
  back?: string;
  children: ReactNode;
};

export function Screen({ title, tagline, back, children }: Props) {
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
        </header>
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
