import type { Metadata, Viewport } from "next";
import { Figtree } from "next/font/google";
import { Suspense, type ReactNode } from "react";
import { Offline } from "@/components/offline";
import { Trail } from "@/components/way-back";
import "./globals.css";
import "./leitura.css";
import "./novidades.css";
import "./offline.css";

const body = Figtree({ subsets: ["latin"], variable: "--body" });

export const metadata: Metadata = {
  title: "Minha estante",
  description: "Sua biblioteca de casa no celular: o que você tem e com quem está cada livro.",
  appleWebApp: { capable: true, title: "Estante", statusBarStyle: "default" },
};

export const viewport: Viewport = { viewportFit: "cover" };

/** Roda antes da primeira pintura, para a tela não piscar clara no modo escuro. */
const THEME_SCRIPT = `(() => {
  const system = matchMedia("(prefers-color-scheme: dark)");
  const apply = () => {
    let chosen = "sistema";
    try { chosen = localStorage.getItem("tema") || chosen; } catch {}
    const dark = chosen === "escuro" || (chosen === "sistema" && system.matches);
    document.documentElement.dataset.theme = dark ? "escuro" : "claro";
    let meta = document.querySelector('meta[name="theme-color"]');
    if (!meta) { meta = document.createElement("meta"); meta.name = "theme-color"; document.head.append(meta); }
    meta.content = dark ? "#26262a" : "#eeeef0";
  };
  apply();
  system.addEventListener("change", apply);
  addEventListener("tema", apply);
})()`;

/** Guarda o aviso de instalação do navegador, para o nosso botão usar. */
const INSTALL_SCRIPT = `addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  window.installEvent = event;
  dispatchEvent(new Event("installready"));
})`;

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR" className={body.variable} suppressHydrationWarning>
      <body>
        <script dangerouslySetInnerHTML={{ __html: `${THEME_SCRIPT};${INSTALL_SCRIPT}` }} />
        <Suspense>
          <Trail />
        </Suspense>
        {children}
        <Offline />
      </body>
    </html>
  );
}
