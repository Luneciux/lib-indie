import Link from "next/link";
import type { ReactNode } from "react";
import { currentUser } from "@/lib/session";
import { Bell } from "./bell";
import { InstallSteps } from "./install-app";
import { Nav } from "./nav";
import { Dots, Sheet } from "./sheet";
import { SignOut } from "./sign-out";
import { ThemePicker } from "./theme-picker";

type Props = {
  /** Põe o topo da tela sobre um bloco cinza. */
  block?: boolean;
  /** Sem título, a própria página traz o seu. */
  title?: ReactNode;
  tagline?: string;
  back?: string;
  /** Fica acima do título. */
  hero?: ReactNode;
  /** Funções da página, no lugar do menu geral. */
  menu?: ReactNode;
  children: ReactNode;
};

async function AppMenu() {
  const user = await currentUser();
  return (
    <Sheet
      title="Menu"
      trigger={<Dots />}
      triggerLabel="Menu"
      items={[
        { label: "Famílias amigas", hint: "Livros e notas de quem mora longe", href: "/amigos" },
        { label: "Minhas listas", href: "/listas" },
        { label: "Histórico de empréstimos", href: "/emprestados/historico" },
        { label: "Importar por foto", href: "/foto" },
        { label: "Aparência", hint: "Claro ou escuro", panel: <ThemePicker /> },
        { label: "Instalar app", hint: "Na tela inicial do celular", panel: <InstallSteps /> },
        {
          label: "Conta",
          hint: user?.email,
          panel: (
            <>
              <p>
                {user?.name}
                <br />
                {user?.email}
              </p>
              <SignOut />
              <p className="hint">
                <Link href="/privacidade">Privacidade</Link> · <Link href="/termos">Termos</Link>
              </p>
            </>
          ),
        },
      ]}
    />
  );
}

export function Screen({ block, title, tagline, back, hero, menu, children }: Props) {
  return (
    <>
      <main className="screen">
        <div className={block ? "head block" : "head"}>
          <header className="top">
            {back ? (
              <Link href={back} className="round" aria-label="Voltar">
                <svg viewBox="0 0 24 24" aria-hidden>
                  <path d="M15 5l-7 7 7 7" />
                </svg>
              </Link>
            ) : (
              <Bell />
            )}
            <Link href="/" className="mark">
              estante
            </Link>
            {menu ?? <AppMenu />}
          </header>
          {hero}
          {title && (
            <div className="headline">
              <h1>{title}</h1>
              {tagline && <p>{tagline}</p>}
            </div>
          )}
        </div>
        {children}
      </main>
      <Nav />
    </>
  );
}
