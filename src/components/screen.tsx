import Link from "next/link";
import { after } from "next/server";
import type { ReactNode } from "react";
import { getDb } from "@/db";
import { currentUser } from "@/lib/session";
import { isSolo } from "@/lib/setup";
import { showsBible } from "@/lib/taste";
import { isAdmin, recordVisit } from "@/lib/usage";
import { Bell } from "./bell";
import { InstallSteps } from "./install-app";
import { Mark } from "./mark";
import { Nav } from "./nav";
import { Dots, Sheet } from "./sheet";
import { SignOut } from "./sign-out";
import { ThemePicker } from "./theme-picker";
import { BackArrow } from "./way-back";

type Props = {
  /** Põe o topo da tela sobre um bloco cinza. */
  block?: boolean;
  /** Sem título, a própria página traz o seu. */
  title?: ReactNode;
  tagline?: string;
  /** Para onde a seta vai quando a pessoa não veio de outra tela do app. */
  back?: string;
  /** Fica acima do título. */
  hero?: ReactNode;
  /** Funções da página, no lugar do menu geral. */
  menu?: ReactNode;
  children: ReactNode;
};

async function AppMenu() {
  const user = await currentUser();
  const [admin, solo, bible] = user ? await Promise.all([isAdmin(getDb(), user.id), isSolo(getDb(), user.id), showsBible(getDb(), user.id)]) : [false, false, false];
  return (
    <Sheet
      title="Menu"
      trigger={<Dots />}
      triggerLabel="Menu"
      items={[
        { label: "Leitura em grupo", hint: "Check-in, disputas e badges", href: "/leitura" },
        { label: "Metas e trilhas", hint: "Um capítulo por dia, com quiz e platina", href: "/leitura/meta" },
        { label: "Pomodoro", hint: "Só o cronômetro", href: "/pomodoro" },
        { label: "Amigos", hint: "O que eles leram, querem ler e têm", href: "/amigos" },
        ...(solo ? [{ label: "Família e casa", hint: "Dividir a estante com quem mora com você ou é da família", href: "/familia" }] : [{ label: "Minhas listas", href: "/listas" }]),
        { label: "Descobrir livros", hint: "Guarde em Quero ler o que você ainda não tem", href: "/descobrir" },
        { label: "Planos de leitura", hint: "Quantas páginas e capítulos ler por dia", href: "/planos" },
        ...(bible ? [{ label: "Bíblia", hint: "Os capítulos que você já leu", href: "/biblia" }] : []),
        { label: "Retrospectiva", hint: "O que você leu, pronto para os stories", href: "/retrospectiva" },
        { label: "Histórico de empréstimos", href: "/emprestados/historico" },
        { label: "Importar por foto", href: "/foto" },
        { label: "Novidades e funções", hint: "O que mudou e tudo o que o app faz", href: "/novidades" },
        ...(admin ? [{ label: "Painel de uso", hint: "Só você vê", href: "/painel" }] : []),
        { label: "Meu perfil de leitor", hint: "Os livros, os gêneros e o jeito de ler que guiam as sugestões", href: "/leitor" },
        { label: "Aparência", hint: "Claro ou escuro", panel: <ThemePicker /> },
        { label: "Usar sem internet", hint: "O que abre sem sinal neste aparelho", href: "/sem-internet" },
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

export async function Screen({ block, title, tagline, back, hero, menu, children }: Props) {
  const user = await currentUser();
  const solo = user ? await isSolo(getDb(), user.id) : false;
  // Depois da resposta, para a tela não esperar.
  if (user) after(() => recordVisit(getDb(), user.id).catch((error) => console.warn("Visita não anotada:", error)));
  return (
    <>
      <main className="screen">
        <div className={block ? "head block" : "head"}>
          <header className="top">
            {back ? (
              <BackArrow href={back} />
            ) : (
              <Bell />
            )}
            <Link href="/" className="mark">
              <Mark />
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
      <Nav solo={solo} />
    </>
  );
}
