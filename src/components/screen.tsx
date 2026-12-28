import Link from "next/link";
import type { ReactNode } from "react";
import { Nav } from "./nav";

type Props = { title: string; back?: string; action?: ReactNode; children: ReactNode };

export function Screen({ title, back, action, children }: Props) {
  return (
    <>
      <main className="screen">
        <header className="top">
          {back && (
            <Link href={back} className="back" aria-label="Voltar">
              ‹
            </Link>
          )}
          <h1>{title}</h1>
          {action}
        </header>
        {children}
      </main>
      <Nav />
    </>
  );
}
