import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Figtree } from "next/font/google";
import type { ReactNode } from "react";
import "./globals.css";

const display = Bricolage_Grotesque({ subsets: ["latin"], variable: "--display" });
const body = Figtree({ subsets: ["latin"], variable: "--body" });

export const metadata: Metadata = {
  title: "Minha estante",
  description: "Sua biblioteca de casa no celular: o que você tem e com quem está cada livro.",
  appleWebApp: { capable: true, title: "Estante", statusBarStyle: "default" },
};

export const viewport: Viewport = { themeColor: "#e9eef0", viewportFit: "cover" };

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR" className={`${display.variable} ${body.variable}`}>
      <body>{children}</body>
    </html>
  );
}
