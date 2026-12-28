import type { Metadata, Viewport } from "next";
import { Figtree } from "next/font/google";
import type { ReactNode } from "react";
import "./globals.css";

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
    meta.content = dark ? "#14121f" : "#fffaf1";
  };
  apply();
  system.addEventListener("change", apply);
  addEventListener("tema", apply);
})()`;

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR" className={body.variable} suppressHydrationWarning>
      <body>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
        {children}
      </body>
    </html>
  );
}
